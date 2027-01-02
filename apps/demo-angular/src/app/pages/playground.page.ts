import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
  type AfterViewInit,
  type OnDestroy,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  SplitContainerRegistry,
  SplitWindowManager,
  type SplitContainerPosition,
  type SplitBackdropOptions,
  type SplitWindowRef,
} from '@split-window/angular';
import { demoErrorText } from '../shared/demo-error';
import { AppearanceEditorComponent } from '../shared/appearance-editor.component';
import { DemoExampleComponent } from '../shared/demo-example.component';
import { NoteTabComponent } from '../shared/tabs';
import { animationFields, invalidAnimationText } from './playground-animation-fields';
import {
  CONTAINER_KEYS,
  CUSTOM_KEYS,
  EASINGS,
  ENGINES,
  MODES,
  ON_FULL,
  ON_REJECT,
  ORIGINS,
  PHASES,
  PRESETS,
  SHAKE_DIRECTIONS,
  PLAYGROUND_SCENARIOS,
  SIDES,
  bodyConfig,
  closeWhenEmptyDefault,
  containerOptions,
  initialState,
  isBody,
  isDialog,
  openOptions,
  phasePreset,
  phaseUsesOrigin,
  playgroundCode,
  scenarioState,
  type ContainerConfig,
  type ContainerKey,
  type CustomKey,
  type OpenConfig,
  type Phase,
  type PhaseConfig,
  type PlaygroundState,
} from './playground.model';

@Component({
  imports: [DemoExampleComponent, FormsModule, AppearanceEditorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Playground</h1>
    <p>Escolha um cenário, ajuste as opções e abra um Content para ver o resultado.</p>
    <label class="demo-field pg-scenario">
      Cenário inicial
      <select data-field="scenario" [ngModel]="scenario()" (ngModelChange)="selectScenario($event)">
        <option value="">Configuração livre</option>
        @for (entry of scenarios; track entry.id) {
          <option [value]="entry.id">{{ entry.title }}</option>
        }
      </select>
    </label>
    <demo-example
      name="playground"
      heading="Configuração interativa"
      [code]="code()"
      [workbench]="true"
    >
      <details>
        <summary>Aparência e templates</summary>
        <demo-appearance-editor [containerKey]="selected()" />
      </details>
      <div class="pg-grid">
        <fieldset>
          <legend>Containers</legend>
          <table class="pg-table">
            <thead>
              <tr>
                <th scope="col">Ativo</th>
                <th scope="col">Container</th>
                <th scope="col">Padrão</th>
                <th scope="col">Opções</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td></td>
                <td>automático</td>
                <td>
                  <input
                    type="radio"
                    name="pg-default"
                    data-default="auto"
                    aria-label="Padrão automático: o primeiro container configurado"
                    [checked]="state().defaultKey === ''"
                    (change)="setDefault('')"
                  />
                </td>
                <td></td>
              </tr>
              @for (key of keys; track key) {
                <tr [class.pg-selected]="selected() === key">
                  <td>
                    <input
                      type="checkbox"
                      [attr.data-enable]="key"
                      [attr.aria-label]="'Ativar ' + key"
                      [checked]="state().containers[key].enabled"
                      (change)="patchContainer(key, { enabled: checked($event) })"
                    />
                  </td>
                  <td>
                    <code>{{ key }}</code>
                    <small class="pg-kind">{{ isBody(key) ? 'body' : 'página' }}</small>
                  </td>
                  <td>
                    <input
                      type="radio"
                      name="pg-default"
                      [attr.data-default]="key"
                      [attr.aria-label]="'Padrão: ' + key"
                      [disabled]="!state().containers[key].enabled"
                      [checked]="state().defaultKey === key"
                      (change)="setDefault(key)"
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      class="demo-button"
                      [attr.data-edit]="key"
                      [attr.aria-label]="'Editar ' + key"
                      [attr.aria-pressed]="selected() === key"
                      (click)="selected.set(key)"
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
          <p class="pg-note">
            Padrão em vigor:
            <code data-field="effective-default">{{ effectiveDefault() ?? 'nenhum' }}</code>
          </p>
        </fieldset>

        <fieldset data-editor>
          @let toast = selected() === 'body-toast';
          <legend>
            Opções de <code data-field="editing">{{ selected() }}</code>
            @if (!current().enabled) {
              <small>(inativo)</small>
            }
          </legend>
          <div class="pg-option-groups">
            <details open>
              <summary>Container</summary>
              <div class="pg-fields">
                <label class="demo-field"
                  >name
                  <input
                    data-field="name"
                    [ngModel]="current().name"
                    (ngModelChange)="patchSelected({ name: $event })"
                  />
                </label>
                <label class="demo-field"
                  >label
                  <input
                    data-field="label"
                    [ngModel]="current().label"
                    (ngModelChange)="patchSelected({ label: $event })"
                /></label>
                @if (!toast) {
                  <label class="demo-field"
                    >mode
                    <select
                      data-field="mode"
                      [ngModel]="current().mode"
                      (ngModelChange)="patchSelected({ mode: $event })"
                    >
                      @for (m of modes; track m) {
                        <option
                          [value]="m"
                          [disabled]="
                            (m === 'inline' && isBody(selected())) ||
                            (selected() === 'body-dialog' && !!m && !isDialog(m))
                          "
                        >
                          {{
                            m ||
                              (selected() === 'body-dialog'
                                ? '(padrão: dialog)'
                                : isBody(selected())
                                  ? '(padrão: overlay)'
                                  : '(padrão: inline)')
                          }}
                        </option>
                      }
                    </select>
                  </label>
                }
                @if (!isBody(selected()) && !isDialog(current().mode, selected())) {
                  <label class="demo-field"
                    >side
                    <select
                      data-field="side"
                      [ngModel]="current().side"
                      (ngModelChange)="patchSelected({ side: $event })"
                    >
                      @for (side of sides; track side) {
                        <option [value]="side">{{ side }}</option>
                      }
                    </select>
                  </label>
                }
              </div>
            </details>
            <details open>
              <summary>Posição e tamanho</summary>
              <div class="pg-fields">
                @if (isDialog(current().mode, selected()) || toast) {
                  @if (!toast) {
                    <label class="demo-check">
                      <input
                        type="checkbox"
                        data-field="positionViewport"
                        [ngModel]="current().position.viewport ?? true"
                        (ngModelChange)="patchPosition({ viewport: $event })"
                      />
                      position.viewport
                    </label>
                  }
                  <label class="demo-field"
                    >position.horizontal
                    <select
                      data-field="positionHorizontal"
                      [ngModel]="current().position.horizontal ?? ''"
                      (ngModelChange)="patchPosition({ horizontal: $event || undefined })"
                    >
                      <option value="">(padrão: {{ toast ? 'right' : 'center' }})</option>
                      <option value="left">left</option>
                      <option value="center">center</option>
                      <option value="right">right</option>
                    </select>
                  </label>
                  <label class="demo-field"
                    >position.vertical
                    <select
                      data-field="positionVertical"
                      [ngModel]="current().position.vertical ?? ''"
                      (ngModelChange)="patchPosition({ vertical: $event || undefined })"
                    >
                      <option value="">(padrão: {{ toast ? 'bottom' : 'center' }})</option>
                      <option value="top">top</option>
                      <option value="center">center</option>
                      <option value="bottom">bottom</option>
                    </select>
                  </label>
                  <label class="demo-field"
                    >position.margin
                    <input
                      data-field="positionMargin"
                      placeholder="ex.: 1rem 24px"
                      [ngModel]="current().position.margin ?? ''"
                      (ngModelChange)="patchPosition({ margin: $event })"
                  /></label>
                  <label class="demo-field"
                    >position.height
                    <input
                      data-field="positionHeight"
                      placeholder="ex.: 180px"
                      [ngModel]="current().position.height ?? ''"
                      (ngModelChange)="patchPosition({ height: $event })"
                  /></label>
                }
                <label class="demo-field"
                  >size
                  <input
                    data-field="size"
                    placeholder="ex.: 320px, 30vw"
                    [ngModel]="current().size"
                    (ngModelChange)="patchSelected({ size: $event })"
                /></label>
                @for (field of containerTextFields; track field.key) {
                  @if (!toast || field.key !== 'snapPoints') {
                    <label
                      >{{ field.label }}
                      <input
                        [attr.data-field]="field.key"
                        [placeholder]="field.placeholder"
                        [ngModel]="current()[field.key]"
                        (ngModelChange)="patchContainerField(field.key, $event)"
                      />
                    </label>
                  }
                }
              </div>
            </details>
            <details open>
              <summary>Painéis e abas</summary>
              <div class="pg-fields">
                @for (field of containerFlags; track field.key) {
                  @if (!toast || field.key === 'useDefaultPreset') {
                    <label class="demo-check">
                      <input
                        type="checkbox"
                        [attr.data-field]="field.key"
                        [ngModel]="current()[field.key]"
                        (ngModelChange)="patchContainerField(field.key, $event)"
                      />
                      {{ field.label }}
                    </label>
                  }
                }
                @if (!toast) {
                  <label class="demo-check">
                    <input
                      type="checkbox"
                      data-field="tabsEnabled"
                      [ngModel]="
                        current().tabsEnabled ??
                        (current().mode === 'dialogo-demo' || !isDialog(current().mode, selected()))
                      "
                      (ngModelChange)="patchSelected({ tabsEnabled: $event })"
                    />
                    tabs.enabled
                  </label>
                  <label class="demo-check">
                    <input
                      type="checkbox"
                      data-field="tabsShowWhenMultiple"
                      [ngModel]="current().showWhenMultiple ?? false"
                      (ngModelChange)="patchSelected({ showWhenMultiple: $event })"
                    />
                    tabs.showWhenMultiple
                  </label>
                  <label class="demo-check">
                    <input
                      type="checkbox"
                      data-field="stackEnabled"
                      [ngModel]="
                        current().stackEnabled ??
                        (current().mode !== 'dialogo-demo' && isDialog(current().mode, selected()))
                      "
                      (ngModelChange)="patchSelected({ stackEnabled: $event })"
                    />
                    stack.enabled
                  </label>
                }
                <label class="demo-field"
                  >stack.max
                  <input
                    type="number"
                    min="1"
                    data-field="stackMax"
                    [ngModel]="current().stackMax"
                    (ngModelChange)="patchSelected({ stackMax: $event ? +$event : null })"
                  />
                </label>
                @if (!toast) {
                  <label class="demo-field"
                    >openPreference
                    <select
                      data-field="openPreference"
                      [ngModel]="current().openPreference"
                      (ngModelChange)="patchSelected({ openPreference: $event })"
                    >
                      <option value="">Padrão do modo</option>
                      <option value="tab">tab</option>
                      <option value="painel">painel</option>
                    </select>
                  </label>
                  <label class="demo-field"
                    >tabs.max
                    <input
                      type="number"
                      min="1"
                      data-field="maxTabs"
                      [ngModel]="current().maxTabs"
                      (ngModelChange)="patchSelected({ maxTabs: $event ? +$event : null })"
                  /></label>
                  <label class="demo-field"
                    >tabs.onFull
                    <select
                      data-field="onFull"
                      [ngModel]="current().onFull"
                      (ngModelChange)="patchSelected({ onFull: $event })"
                    >
                      <option value="">(padrão do modo)</option>
                      @for (o of onFull; track o) {
                        <option [value]="o">{{ o }}</option>
                      }
                    </select>
                  </label>
                  <label class="demo-field"
                    >tabs.onReject
                    <select
                      data-field="onReject"
                      [ngModel]="current().onReject"
                      (ngModelChange)="patchSelected({ onReject: $event })"
                    >
                      <option value="">(padrão do modo)</option>
                      @for (o of onReject; track o) {
                        <option [value]="o">{{ o }}</option>
                      }
                    </select>
                  </label>
                  <label class="demo-check"
                    ><input
                      type="checkbox"
                      data-field="closeWhenEmpty"
                      [ngModel]="
                        current().closeWhenEmpty ??
                        closeWhenEmptyDefault(selected(), current().mode)
                      "
                      (ngModelChange)="patchSelected({ closeWhenEmpty: $event })"
                    />
                    closeWhenEmpty</label
                  >
                }
              </div>
            </details>
            <details open>
              <summary>Animação</summary>
              <div class="pg-fields">
                <label class="demo-check"
                  ><input
                    type="checkbox"
                    data-field="animation"
                    [ngModel]="current().animation"
                    (ngModelChange)="patchSelected({ animation: $event })"
                  />
                  animation</label
                >
                @if (current().animation) {
                  <label class="demo-field"
                    >animationEngine
                    <select
                      data-field="engine"
                      [ngModel]="current().engine"
                      (ngModelChange)="patchSelected({ engine: $event })"
                    >
                      @for (e of engines; track e) {
                        <option [value]="e">{{ e || '(o primeiro registrado: css)' }}</option>
                      }
                    </select>
                  </label>
                  <p class="pg-note">
                    Opções iguais na entrada e na saída vão para o topo de <code>animation</code> no
                    código.
                  </p>
                  <label class="demo-check">
                    <input
                      type="checkbox"
                      data-field="attentionEnabled"
                      [ngModel]="current().attentionEnabled"
                      (ngModelChange)="patchSelected({ attentionEnabled: $event })"
                    />
                    animation.attention
                  </label>
                  @for (phase of phases; track phase) {
                    @if (phase !== 'attention' || current().attentionEnabled) {
                      @let preset = phasePreset(selected(), current(), phase);
                      <fieldset class="pg-phase" [attr.data-phase]="phase">
                        <legend>
                          animation.{{ phase }} ({{
                            phase === 'show'
                              ? 'abertura'
                              : phase === 'hide'
                                ? 'fechamento'
                                : 'atenção'
                          }})
                        </legend>
                        <label class="demo-field"
                          >preset
                          <select
                            [attr.data-field]="phase + '-preset'"
                            [ngModel]="current()[phase].preset"
                            (ngModelChange)="patchPhase(phase, { preset: $event })"
                          >
                            @for (p of presets; track p) {
                              @if (phase === 'attention' || p !== 'slide-com-giro') {
                                <option [value]="p">
                                  {{ p || (phase === 'attention' ? '(pulse)' : '(pelo modo)') }}
                                </option>
                              }
                            }
                          </select>
                        </label>
                        <label class="demo-field"
                          >duration (ms)
                          <input
                            type="number"
                            min="0"
                            [attr.data-field]="phase + '-duration'"
                            [ngModel]="current()[phase].duration"
                            (ngModelChange)="patchPhase(phase, { duration: number($event) })"
                        /></label>
                        <label class="demo-field"
                          >delay (ms)
                          <input
                            type="number"
                            min="0"
                            [attr.data-field]="phase + '-delay'"
                            [ngModel]="current()[phase].delay"
                            (ngModelChange)="patchPhase(phase, { delay: number($event) })"
                        /></label>
                        <label class="demo-field"
                          >easing
                          <select
                            [attr.data-field]="phase + '-easing'"
                            [ngModel]="current()[phase].easing"
                            (ngModelChange)="patchPhase(phase, { easing: $event })"
                          >
                            @for (e of easings; track e) {
                              <option [value]="e">{{ easingLabel(e, phase) }}</option>
                            }
                          </select>
                        </label>
                        @if (current()[phase].easing === 'cubic') {
                          <label class="demo-field"
                            >cubicBezier([x1, y1, x2, y2])
                            <input
                              [attr.data-field]="phase + '-cubic'"
                              placeholder="0.2, 0, 0, 1"
                              [ngModel]="current()[phase].cubic"
                              (ngModelChange)="patchPhase(phase, { cubic: $event })"
                          /></label>
                        }
                        @if (phaseUsesOrigin(selected(), current(), phase)) {
                          <label class="demo-field"
                            >origin
                            <select
                              [attr.data-field]="phase + '-origin'"
                              [ngModel]="current()[phase].origin"
                              (ngModelChange)="patchPhase(phase, { origin: $event })"
                            >
                              @for (o of origins; track o) {
                                <option [value]="o">
                                  {{
                                    o ||
                                      (preset === 'scale' ||
                                      preset === 'scaleFade' ||
                                      preset === 'tilt' ||
                                      preset === 'flip' ||
                                      preset === 'stretch' ||
                                      preset === 'pulse'
                                        ? '(center)'
                                        : '(o lado do container)')
                                  }}
                                </option>
                              }
                            </select>
                          </label>
                        }
                        @if (
                          preset === 'slide' ||
                          preset === 'slideFade' ||
                          preset === 'slide-com-giro'
                        ) {
                          <label class="demo-field"
                            >distance (slide)
                            <input
                              [attr.data-field]="phase + '-distance'"
                              placeholder="100% (px ou comprimento CSS)"
                              [ngModel]="current()[phase].distance"
                              (ngModelChange)="patchPhase(phase, { distance: $event })"
                          /></label>
                        }
                        @if (
                          preset === 'pulse' ||
                          preset === 'shake' ||
                          (phase === 'attention' && preset === 'explode')
                        ) {
                          <label class="demo-field"
                            >{{
                              preset === 'pulse'
                                ? 'Pulsadas'
                                : preset === 'shake'
                                  ? 'Oscilações'
                                  : 'Explosões'
                            }}
                            (1 a 100)
                            <input
                              type="number"
                              min="1"
                              max="100"
                              step="1"
                              placeholder="1"
                              [attr.data-field]="phase + '-count'"
                              [ngModel]="current()[phase].count"
                              (ngModelChange)="patchPhase(phase, { count: number($event) })"
                          /></label>
                        }
                        @if (preset === 'shake') {
                          <label class="demo-field"
                            >Direção inicial
                            <select
                              [attr.data-field]="phase + '-direction'"
                              [ngModel]="current()[phase].direction"
                              (ngModelChange)="patchPhase(phase, { direction: $event })"
                            >
                              @for (direction of shakeDirections; track direction) {
                                <option [value]="direction">
                                  {{ direction || '(horizontal)' }}
                                </option>
                              }
                            </select>
                          </label>
                          <label class="demo-field"
                            >Intensidade (px)
                            <input
                              type="number"
                              min="0"
                              step="any"
                              placeholder="8"
                              [attr.data-field]="phase + '-level'"
                              [ngModel]="current()[phase].level"
                              (ngModelChange)="patchPhase(phase, { level: number($event) })"
                            />
                          </label>
                          <label class="demo-field"
                            >Amortecimento
                            <input
                              type="number"
                              min="0"
                              max="1"
                              step="0.1"
                              placeholder="0.6"
                              [attr.data-field]="phase + '-damping'"
                              [ngModel]="current()[phase].damping"
                              (ngModelChange)="patchPhase(phase, { damping: number($event) })"
                            />
                          </label>
                        }
                        @if (
                          preset === 'shake' ||
                          preset === 'slideFade' ||
                          preset === 'scaleFade' ||
                          preset === 'blurFade'
                        ) {
                          @for (field of opacityFields; track field) {
                            @if (
                              field !== 'returnOpacity' ||
                              (phase === 'attention' && preset !== 'shake')
                            ) {
                              <label class="demo-field"
                                >{{ field }}
                                <input
                                  type="number"
                                  min="0"
                                  max="1"
                                  step="0.05"
                                  [attr.data-field]="phase + '-' + field"
                                  [ngModel]="current()[phase][field]"
                                  (ngModelChange)="patchPhaseField(phase, field, number($event))"
                                />
                              </label>
                            }
                          }
                        }
                        @if (
                          preset === 'shake' ||
                          preset === 'slideFade' ||
                          preset === 'scaleFade' ||
                          animationFields(preset, phase).length
                        ) {
                          @for (field of phaseFlags; track field) {
                            @if (
                              field === 'respectReducedMotion' ||
                              (preset === 'slideFade' &&
                                phase !== 'attention' &&
                                (field !== 'continueGesture' || phase === 'hide'))
                            ) {
                              <label class="demo-field"
                                >{{ field }}
                                <select
                                  [attr.data-field]="phase + '-' + field"
                                  [ngModel]="current()[phase][field]"
                                  (ngModelChange)="patchPhaseField(phase, field, $event)"
                                >
                                  <option [ngValue]="null">Padrão</option>
                                  <option [ngValue]="true">Sim</option>
                                  <option [ngValue]="false">Não</option>
                                </select>
                              </label>
                            }
                          }
                        }
                        @for (field of animationFields(preset, phase); track field.key) {
                          <label class="demo-field" [htmlFor]="'pg-' + phase + '-' + field.key">
                            {{ field.label }}
                            @if (field.kind === 'select') {
                              <select
                                [attr.data-field]="phase + '-' + field.key"
                                [id]="'pg-' + phase + '-' + field.key"
                                [ngModel]="current()[phase].effect[field.key] ?? ''"
                                (ngModelChange)="patchEffectField(phase, field.key, $event)"
                              >
                                <option value="">Padrão</option>
                                @for (choice of field.choices; track choice) {
                                  <option [value]="choice">{{ choice }}</option>
                                }
                              </select>
                            } @else if (field.kind === 'number') {
                              <input
                                type="number"
                                [attr.min]="field.min"
                                [attr.max]="field.max"
                                [attr.step]="field.step ?? 'any'"
                                [attr.data-field]="phase + '-' + field.key"
                                [id]="'pg-' + phase + '-' + field.key"
                                [ngModel]="current()[phase].effect[field.key]"
                                (ngModelChange)="patchEffectField(phase, field.key, number($event))"
                              />
                            } @else {
                              @let invalid =
                                invalidAnimationText(field, current()[phase].effect[field.key]);
                              <input
                                [attr.aria-invalid]="invalid ? true : null"
                                [attr.aria-describedby]="
                                  invalid ? 'pg-error-' + phase + '-' + field.key : null
                                "
                                [attr.data-field]="phase + '-' + field.key"
                                [id]="'pg-' + phase + '-' + field.key"
                                [ngModel]="current()[phase].effect[field.key]"
                                (ngModelChange)="patchEffectField(phase, field.key, $event)"
                              />
                              @if (invalid) {
                                <span [id]="'pg-error-' + phase + '-' + field.key"
                                  >Use um valor CSS válido.</span
                                >
                              }
                            }
                          </label>
                        }
                        @if (preset === 'scaleFade') {
                          @for (field of scaleFields; track field) {
                            @if (field !== 'returnScale' || phase === 'attention') {
                              <label class="demo-field"
                                >{{ field }}
                                <input
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  [attr.data-field]="phase + '-' + field"
                                  [ngModel]="current()[phase][field]"
                                  (ngModelChange)="patchPhaseField(phase, field, number($event))"
                                />
                              </label>
                            }
                          }
                        }
                        @if (preset === 'explode') {
                          <label class="demo-field"
                            >Linhas (1 a 100)
                            <input
                              type="number"
                              min="1"
                              max="100"
                              step="1"
                              placeholder="4"
                              [attr.data-field]="phase + '-rows'"
                              [ngModel]="current()[phase].rows"
                              (ngModelChange)="patchPhase(phase, { rows: number($event) })"
                          /></label>
                          <label class="demo-field"
                            >Colunas (1 a 100)
                            <input
                              type="number"
                              min="1"
                              max="100"
                              step="1"
                              placeholder="4"
                              [attr.data-field]="phase + '-columns'"
                              [ngModel]="current()[phase].columns"
                              (ngModelChange)="patchPhase(phase, { columns: number($event) })"
                          /></label>
                          <label class="demo-field"
                            >Distância (px)
                            <input
                              type="number"
                              min="0"
                              step="any"
                              placeholder="Variável"
                              [attr.data-field]="phase + '-distance'"
                              [ngModel]="current()[phase].explodeDistance"
                              (ngModelChange)="
                                patchPhase(phase, { explodeDistance: number($event) })
                              "
                          /></label>
                          <label class="demo-field"
                            >Rotação (graus)
                            <input
                              type="number"
                              min="0"
                              step="any"
                              placeholder="Variável"
                              [attr.data-field]="phase + '-rotation'"
                              [ngModel]="current()[phase].rotation"
                              (ngModelChange)="patchPhase(phase, { rotation: number($event) })"
                          /></label>
                        }
                        @if (preset === 'scale') {
                          <label class="demo-field"
                            >scale (1 é o tamanho original)
                            <input
                              type="number"
                              min="0.05"
                              step="0.05"
                              placeholder="0.9"
                              [attr.data-field]="phase + '-scale'"
                              [ngModel]="current()[phase].scale"
                              (ngModelChange)="patchPhase(phase, { scale: number($event) })"
                          /></label>
                        }
                      </fieldset>
                    }
                  }
                }
              </div>
            </details>
            <details open>
              <summary>{{ toast ? 'Aparência' : 'Backdrop e aparência' }}</summary>
              <div class="pg-fields">
                <label class="demo-field"
                  >panelClass
                  <input
                    data-field="panelClass"
                    placeholder="ex.: demo-drawer"
                    [ngModel]="current().panelClass"
                    (ngModelChange)="patchSelected({ panelClass: $event })"
                /></label>
                @if (!toast) {
                  <label class="demo-field">
                    backdrop
                    <select
                      data-field="backdrop"
                      [ngModel]="backdropSetting()"
                      (ngModelChange)="setBackdrop($event)"
                    >
                      <option value="inherit">Padrão do modo</option>
                      <option value="off">Desativado</option>
                      <option value="custom">Configurar</option>
                    </select>
                  </label>
                  @if (backdropSetting() === 'custom') {
                    @let blur = backdropOptions().blur;
                    @for (field of backdropFields; track field) {
                      <label class="demo-field">
                        backdrop.{{ field }}
                        <select
                          [attr.data-field]="'backdrop-' + field"
                          [ngModel]="
                            backdropOptions()[field] === undefined
                              ? ''
                              : backdropOptions()[field]
                                ? 'true'
                                : 'false'
                          "
                          (ngModelChange)="
                            patchBackdrop(field, $event === '' ? undefined : $event === 'true')
                          "
                        >
                          <option value="">Padrão</option>
                          <option value="true">Sim</option>
                          <option value="false">Não</option>
                        </select>
                      </label>
                    }
                    <label class="demo-field">
                      Cor do backdrop
                      <input
                        data-field="backdrop-color"
                        placeholder="ex.: var(--dialog-backdrop-color, #000)"
                        [ngModel]="backdropOptions().color ?? ''"
                        (ngModelChange)="patchBackdrop('color', $event.trim() ? $event : undefined)"
                      />
                    </label>
                    <label class="demo-field">
                      Opacidade da cor (0–1)
                      <input
                        type="number"
                        data-field="backdrop-opacity"
                        min="0"
                        max="1"
                        step="any"
                        [ngModel]="backdropOptions().opacity ?? null"
                        (ngModelChange)="patchBackdrop('opacity', number($event) ?? undefined)"
                      />
                    </label>
                    <label class="demo-field">
                      backdrop.blur
                      <select
                        data-field="backdrop-blur"
                        [ngModel]="blur === undefined ? '' : blur === false ? 'off' : 'on'"
                        (ngModelChange)="
                          patchBackdrop('blur', $event === '' ? undefined : $event === 'on')
                        "
                      >
                        <option value="">Padrão</option>
                        <option value="on">Ativado</option>
                        <option value="off">Desativado</option>
                      </select>
                    </label>
                    @if (blur !== undefined && blur !== false) {
                      <label class="demo-field">
                        Raio do desfoque (px)
                        <input
                          type="number"
                          data-field="backdrop-blur-radius"
                          min="0"
                          step="any"
                          placeholder="4"
                          [ngModel]="blur === true ? null : blur"
                          (ngModelChange)="patchBackdrop('blur', number($event) ?? true)"
                        />
                      </label>
                    }
                  }
                  <label class="demo-field">
                    scrollLock
                    <select
                      data-field="scrollLock"
                      [ngModel]="
                        current().scrollLock === false ? 'off' : (current().scrollLock ?? '')
                      "
                      (ngModelChange)="
                        patchSelected({
                          scrollLock: $event === '' ? undefined : $event === 'off' ? false : $event,
                        })
                      "
                    >
                      <option value="">Padrão do modo</option>
                      <option value="off">Desativado</option>
                      <option value="parent" [disabled]="isBody(selected())">
                        Ancestral rolável
                      </option>
                      <option value="window">Janela</option>
                    </select>
                  </label>
                }
              </div>
            </details>
            @if (!toast) {
              <details open>
                <summary>Tela cheia e zonas de soltura</summary>
                <div class="pg-fields">
                  <label class="demo-check"
                    ><input
                      type="checkbox"
                      data-field="expand"
                      [ngModel]="current().expand"
                      (ngModelChange)="patchSelected({ expand: $event })"
                    />
                    expand (tela cheia)</label
                  >
                  @if (current().expand) {
                    <label class="demo-field"
                      >expand.maxWidth
                      <input
                        data-field="expandMaxWidth"
                        placeholder="ex.: 800 ou 60vw"
                        [ngModel]="current().expandMaxWidth"
                        (ngModelChange)="patchSelected({ expandMaxWidth: $event })"
                    /></label>
                    <label class="demo-field"
                      >expand.margin
                      <input
                        type="number"
                        min="0"
                        data-field="expandMargin"
                        [ngModel]="current().expandMargin"
                        (ngModelChange)="patchSelected({ expandMargin: +$event || 0 })"
                    /></label>
                    <label class="demo-field"
                      >expand.align
                      <select
                        data-field="expandAlign"
                        [ngModel]="current().expandAlign"
                        (ngModelChange)="patchSelected({ expandAlign: $event })"
                      >
                        <option value="center">center</option>
                        <option value="start">start</option>
                        <option value="end">end</option>
                      </select>
                    </label>
                  }
                  <label class="demo-field"
                    >closedDropZone.width
                    <input
                      type="number"
                      min="1"
                      data-field="dropZoneWidth"
                      [ngModel]="current().dropZoneWidth"
                      (ngModelChange)="patchSelected({ dropZoneWidth: $event ? +$event : null })"
                  /></label>
                  <label class="demo-field"
                    >closedDropZone.height
                    <input
                      type="number"
                      min="1"
                      data-field="dropZoneHeight"
                      [ngModel]="current().dropZoneHeight"
                      (ngModelChange)="patchSelected({ dropZoneHeight: $event ? +$event : null })"
                  /></label>
                </div>
              </details>
            }
          </div>
        </fieldset>

        <fieldset>
          <legend>Abertura</legend>
          <label class="demo-field"
            >openMode
            <select
              data-field="openMode"
              [ngModel]="openMode()"
              (ngModelChange)="patchOpen({ openMode: $event })"
            >
              <option value="auto">auto</option>
              <option value="tab" [disabled]="openingToast()">tab</option>
              <option value="painel">painel</option>
            </select>
          </label>
          <label class="demo-field"
            >containerKey
            <select
              data-field="target"
              [ngModel]="state().open.target"
              (ngModelChange)="patchOpen({ target: $event })"
            >
              <option value="">(o padrão)</option>
              @for (key of keys; track key) {
                <option [value]="key" [disabled]="!state().containers[key].enabled">
                  {{ key }}
                </option>
              }
            </select>
          </label>
          <label class="demo-field"
            >title
            <input
              data-field="title"
              placeholder="vazio: labels.defaultTitle"
              [ngModel]="state().open.title"
              (ngModelChange)="patchOpen({ title: $event })"
          /></label>
          <label class="demo-field"
            >groupKey
            <input
              data-field="groupKey"
              [ngModel]="state().open.groupKey"
              (ngModelChange)="patchOpen({ groupKey: $event })"
          /></label>
          <label class="demo-field"
            >inputs.text
            <input
              data-field="text"
              [ngModel]="state().open.text"
              (ngModelChange)="patchOpen({ text: $event })"
          /></label>
          <label class="demo-check"
            ><input
              type="checkbox"
              data-field="activate"
              [ngModel]="state().open.activate"
              (ngModelChange)="patchOpen({ activate: $event })"
            />
            activate</label
          >
          <label class="demo-check"
            ><input
              type="checkbox"
              data-field="closable"
              [ngModel]="state().open.closable"
              (ngModelChange)="patchOpen({ closable: $event })"
            />
            closable</label
          >
          <label class="demo-check"
            ><input
              type="checkbox"
              data-field="confirmClose"
              [ngModel]="state().open.confirmClose"
              (ngModelChange)="patchOpen({ confirmClose: $event })"
            />
            canClose com confirm()</label
          >
          <label class="demo-check"
            ><input
              type="checkbox"
              data-field="lockToContainer"
              [ngModel]="state().open.lockToContainer"
              (ngModelChange)="patchOpen({ lockToContainer: $event })"
            />
            canMove só no container de origem</label
          >
          <label class="demo-check">
            <input
              type="checkbox"
              data-field="persist"
              [ngModel]="state().open.persist"
              (ngModelChange)="patchOpen({ persist: $event })"
            />
            Manter instância após fechar
          </label>
          <label>
            Movimentação do Content
            <select
              data-field="canMove"
              [ngModel]="state().open.movement"
              [disabled]="state().open.lockToContainer"
              (ngModelChange)="patchOpen({ movement: $event })"
            >
              <option value="">Padrão</option>
              <option [ngValue]="false">Desativada</option>
              <option value="same-panel">Dentro do Painel</option>
              <option value="same-container">Entre Painéis do Container</option>
              <option value="any-container">Entre Containers</option>
            </select>
          </label>
          <label>
            Tamanho na abertura
            <select
              data-field="panelSize"
              [ngModel]="state().open.panelSize"
              (ngModelChange)="patchOpen({ panelSize: $event })"
            >
              <option value="">Padrão do Container</option>
              <option value="compacto">Preset compacto</option>
              <option value="custom">Personalizado</option>
            </select>
          </label>
          @if (state().open.panelSize === 'custom') {
            <label
              >Largura
              <input
                data-field="panelWidth"
                [ngModel]="state().open.panelWidth"
                (ngModelChange)="patchOpen({ panelWidth: $event })"
              />
            </label>
            <label
              >Altura
              <input
                data-field="panelHeight"
                [ngModel]="state().open.panelHeight"
                (ngModelChange)="patchOpen({ panelHeight: $event })"
              />
            </label>
          }
        </fieldset>
      </div>
      <div demo-toolbar class="pg-toolbar">
        <div class="demo-actions">
          <button type="button" class="demo-button primary" data-action="open" (click)="open()">
            Abrir Content
          </button>
          <button type="button" class="demo-button" data-action="open-3" (click)="open(3)">
            Abrir 3
          </button>
          <button type="button" class="demo-button" data-action="create" (click)="create()">
            create()
          </button>
          <button
            type="button"
            class="demo-button"
            data-action="ref-open"
            [disabled]="!created() || createdOpen()"
            (click)="openCreated()"
          >
            ref.open()
          </button>
          <button
            type="button"
            class="demo-button"
            data-action="ref-destroy"
            [disabled]="!created()"
            (click)="destroyCreated()"
          >
            ref.destroy()
          </button>
          <button
            type="button"
            class="demo-button"
            data-action="dismiss-all"
            (click)="dismissAll()"
          >
            Fechar todos
          </button>
          <button type="button" class="demo-button" data-action="reset" (click)="reset()">
            Restaurar padrões
          </button>
        </div>
        @if (error()) {
          <p role="alert" class="error" data-field="error">{{ error() }}</p>
        }
      </div>
      <div demo-preview>
        <h3 class="pg-preview-title">Demonstração</h3>
        <div class="pg-stage">
          <div class="pg-row">
            <div
              #esquerdo
              class="pg-host pg-host--side"
              data-host="esquerdo"
              [class.pg-off]="!state().containers.esquerdo.enabled"
            ></div>
            <div class="pg-content">Conteúdo da página (containers esquerdo e direito)</div>
            <div
              #direito
              class="pg-host pg-host--side"
              data-host="direito"
              [class.pg-off]="!state().containers.direito.enabled"
            ></div>
          </div>
          <div class="pg-row pg-row--column">
            <div class="pg-content">Conteúdo da página (container inferior)</div>
            <div
              #inferior
              class="pg-host pg-host--bottom"
              data-host="inferior"
              [class.pg-off]="!state().containers.inferior.enabled"
            ></div>
          </div>
        </div>
      </div>
    </demo-example>
  `,
  styles: `
    .pg-grid {
      display: grid;
      gap: 0.85rem;
      min-width: 0;
    }
    .pg-scenario {
      max-width: 22rem;
    }
    .pg-toolbar {
      position: sticky;
      top: 0;
      z-index: 2;
      background: var(--demo-bg);
      border-bottom: 1px solid var(--demo-border);
      padding: 0.35rem clamp(0.85rem, 2vw, 1.25rem);
    }
    .pg-toolbar .demo-actions {
      margin: 0.25rem 0;
    }
    .pg-toolbar .error {
      margin: 0.3rem 0;
    }
    @media (max-width: 720px) {
      .pg-toolbar {
        top: 3.5rem;
      }
      .pg-toolbar button {
        padding: 0.3rem 0.45rem;
        font-size: 0.82rem;
      }
    }
    .pg-preview-title {
      margin: 0;
    }
    .pg-option-groups {
      display: grid;
      gap: 0.5rem;
    }
    .pg-option-groups details {
      border: 1px solid var(--demo-border);
      border-radius: 6px;
    }
    .pg-option-groups summary {
      font-size: 0.88rem;
      font-weight: 650;
      padding: 0.55rem;
      cursor: pointer;
    }
    .pg-fields {
      display: grid;
      gap: 0.6rem;
      padding: 0.5rem 0.6rem 0.65rem;
    }
    .pg-fields label:has(> input:not([type='checkbox'])) {
      display: grid;
      gap: 0.25rem;
    }
    .pg-table :is(td, th) {
      overflow-wrap: anywhere;
    }
    @media (max-width: 420px) {
      .pg-table .pg-kind {
        display: none;
      }
      .pg-grid fieldset {
        padding-inline: 0.4rem;
      }
    }
    fieldset {
      border: 1px solid var(--demo-border);
      border-radius: 6px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
    }
    .pg-table {
      border-collapse: collapse;
      font-size: 0.85rem;
    }
    .pg-table th,
    .pg-table td {
      padding: 2px 4px;
      text-align: left;
      border-bottom: 1px solid var(--demo-border);
    }
    .pg-selected {
      background: var(--demo-surface);
    }
    .pg-phase {
      gap: 6px;
    }
    .pg-kind,
    .pg-note {
      color: var(--demo-muted);
      font-size: 0.8rem;
    }
    .pg-kind {
      margin-inline-start: 0.35em;
    }
    .demo-check {
      display: flex;
      gap: 6px;
      align-items: center;
      font-size: 0.9rem;
    }
    .error {
      color: #cf222e;
    }
    .pg-stage {
      display: grid;
      gap: 12px;
      max-height: clamp(245px, 48vh, 455px);
      overflow: auto;
    }
    .pg-row {
      display: flex;
      height: 260px;
      border: 1px dashed var(--demo-border);
      border-radius: 6px;
      overflow: hidden;
    }
    .pg-row--column {
      flex-direction: column;
      height: 320px;
    }
    .pg-content {
      flex: 1 1 auto;
      min-width: 0;
      min-height: 0;
      padding: 12px;
      color: var(--demo-muted);
    }
    .pg-host--side {
      flex: 0 0 min(280px, 66%);
      min-width: 0;
    }
    .pg-host--bottom {
      flex: 0 0 170px;
      min-height: 0;
    }
    .pg-off {
      display: none;
    }
  `,
})
export default class PlaygroundPage implements AfterViewInit, OnDestroy {
  private readonly manager = inject(SplitWindowManager);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private viewReady = false;
  private readonly registry = inject(SplitContainerRegistry);
  private readonly esquerdo = viewChild.required<ElementRef<HTMLElement>>('esquerdo');
  private readonly direito = viewChild.required<ElementRef<HTMLElement>>('direito');
  private readonly inferior = viewChild.required<ElementRef<HTMLElement>>('inferior');
  private readonly hosts: Record<CustomKey, () => ElementRef<HTMLElement>> = {
    esquerdo: this.esquerdo,
    direito: this.direito,
    inferior: this.inferior,
  };
  /** Options applied to each registered container of the page, as JSON. */
  private readonly applied = new Map<CustomKey, string>();
  private appliedBody: string | null = null;
  private readonly contents = new Set<SplitWindowRef>();

  readonly keys = CONTAINER_KEYS;
  readonly modes = MODES;
  readonly sides = SIDES;
  readonly engines = ENGINES;
  readonly presets = PRESETS;
  readonly shakeDirections = SHAKE_DIRECTIONS;
  readonly opacityFields = ['fromOpacity', 'toOpacity', 'returnOpacity'] as const;
  readonly scaleFields = ['fromScale', 'toScale', 'returnScale'] as const;
  protected readonly animationFields = animationFields;
  protected readonly invalidAnimationText = invalidAnimationText;
  readonly phaseFlags = ['respectReducedMotion', 'animateLayout', 'continueGesture'] as const;
  readonly phases = PHASES;
  readonly origins = ORIGINS;
  readonly phasePreset = phasePreset;
  readonly phaseUsesOrigin = phaseUsesOrigin;
  readonly easings = EASINGS;
  readonly onFull = ON_FULL;
  readonly onReject = ON_REJECT;
  readonly backdropFields = [
    'visible',
    'viewport',
    'blockOutsideClick',
    'closeOnOutsideClick',
  ] as const;
  readonly isBody = isBody;
  readonly isDialog = isDialog;
  readonly closeWhenEmptyDefault = closeWhenEmptyDefault;

  readonly scenarios = PLAYGROUND_SCENARIOS;
  readonly scenario = signal('');
  readonly state = signal<PlaygroundState>(initialState());
  readonly selected = signal<ContainerKey>('esquerdo');
  readonly current = computed(() => this.state().containers[this.selected()]);
  readonly code = computed(() => playgroundCode(this.state(), this.effectiveDefault()));
  protected readonly openingToast = computed(
    () => (this.state().open.target || this.effectiveDefault()) === 'body-toast',
  );
  protected readonly openMode = computed(
    () => openOptions(this.state(), this.effectiveDefault()).openMode ?? 'auto',
  );
  readonly error = signal('');
  readonly created = signal<SplitWindowRef | null>(null);
  readonly createdOpen = signal(false);
  readonly containerTextFields = [
    { key: 'presetWidth', label: 'Largura do preset compacto', placeholder: '360px' },
    { key: 'presetHeight', label: 'Altura do preset compacto', placeholder: '40vh' },
    { key: 'snapPoints', label: 'Pontos de parada', placeholder: '180px, 45vh' },
  ] as const;
  readonly containerFlags = [
    { key: 'useDefaultPreset', label: 'Usar preset compacto como padrão' },
    { key: 'dialogChoice', label: 'Permitir modo Diálogo central' },
    { key: 'canMovePanel', label: 'Permitir mover Painéis' },
    { key: 'canMoveContent', label: 'Permitir mover Contents' },
    { key: 'gesturesDismiss', label: 'Permitir recolher com gesto' },
  ] as const;
  readonly effectiveDefault = signal<string | null>(null);

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const id = params.get('cenario') ?? '';
      if (id === this.scenario()) return;
      this.scenario.set(id);
      this.destroyScenarioContents();
      const { state, selected } = scenarioState(id);
      this.state.set(state);
      this.selected.set(selected);
      if (this.viewReady) this.apply();
    });
  }

  selectScenario(id: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { cenario: id || null },
      queryParamsHandling: 'merge',
    });
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.apply();
  }

  ngOnDestroy(): void {
    this.destroyScenarioContents();
    for (const key of CUSTOM_KEYS) {
      if (this.registry.hasContainer(key)) this.registry.unregisterContainer(key);
    }
    // Back to the app configuration: body-right, as the default.
    this.registry.useBodyContainers();
  }

  checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  patchContainerField<K extends keyof ContainerConfig>(key: K, value: ContainerConfig[K]): void {
    this.patchSelected({ [key]: value });
  }

  patchContainer(key: ContainerKey, change: Partial<ContainerConfig>): void {
    this.state.update((s) => ({
      ...s,
      containers: { ...s.containers, [key]: { ...s.containers[key], ...change } },
    }));
    this.apply();
  }

  patchSelected(change: Partial<ContainerConfig>): void {
    this.patchContainer(this.selected(), change);
  }

  backdropSetting(): 'inherit' | 'off' | 'custom' {
    const backdrop = this.current().backdrop;
    return backdrop === undefined ? 'inherit' : backdrop === false ? 'off' : 'custom';
  }

  backdropOptions(): SplitBackdropOptions {
    const backdrop = this.current().backdrop;
    return typeof backdrop === 'object' ? backdrop : {};
  }

  setBackdrop(setting: string): void {
    this.patchSelected({
      backdrop: setting === 'inherit' ? undefined : setting === 'off' ? false : {},
    });
  }

  patchBackdrop<K extends keyof SplitBackdropOptions>(
    field: K,
    value: SplitBackdropOptions[K],
  ): void {
    const options = { ...this.backdropOptions() };
    if (value === undefined) delete options[field];
    else options[field] = value;
    this.patchSelected({ backdrop: options });
  }

  patchPosition(change: SplitContainerPosition): void {
    this.patchSelected({ position: { ...this.current().position, ...change } });
  }

  protected patchPhaseField<K extends keyof PhaseConfig>(
    phase: Phase,
    field: K,
    value: PhaseConfig[K],
  ): void {
    this.patchPhase(phase, { [field]: value });
  }

  protected patchEffectField(phase: Phase, key: string, value: string | number | null): void {
    this.patchPhase(phase, { effect: { ...this.current()[phase].effect, [key]: value } });
  }

  patchPhase(phase: Phase, change: Partial<PhaseConfig>): void {
    this.patchSelected({ [phase]: { ...this.current()[phase], ...change } });
  }

  /** Number of a numeric field, or `null` when empty. */
  number(value: unknown): number | null {
    return value === '' || value === null || value === undefined ? null : Number(value);
  }

  easingLabel(easing: string, phase: Phase): string {
    if (easing === '') {
      if (phase === 'attention') return '(padrão: easeInOut)';
      return phase === 'hide' ? '(padrão: accelerate)' : '(padrão: decelerate)';
    }
    if (easing === 'spring-bouncy') return 'spring({ stiffness: 200, damping: 12 })';
    if (easing === 'spring') return 'spring()';
    if (easing === 'cubic') return 'cubicBezier([...])';
    return `SPLIT_EASINGS.${easing}`;
  }

  patchOpen(change: Partial<OpenConfig>): void {
    this.state.update((s) => ({ ...s, open: { ...s.open, ...change } }));
  }

  setDefault(key: '' | ContainerKey): void {
    this.state.update((s) => ({ ...s, defaultKey: key }));
    this.apply();
  }

  reset(): void {
    this.destroyScenarioContents();
    const { state, selected } = scenarioState(this.scenario());
    this.state.set(state);
    this.selected.set(selected);
    this.apply();
  }

  open(count = 1): void {
    this.error.set('');
    for (let i = 0; i < count; i++) {
      try {
        const ref = this.manager.open(NoteTabComponent, this.contentOptions());
        if (ref.rejected) {
          this.error.set('Aba cancelada pelo onReject.');
        } else {
          this.contents.add(ref);
          ref.destroyed.subscribe(() => this.contents.delete(ref));
        }
      } catch (e) {
        this.error.set(demoErrorText(e));
        return;
      }
    }
  }

  create(): void {
    this.error.set('');
    this.destroyCreated();
    try {
      const ref = this.manager.create(NoteTabComponent, this.contentOptions());
      this.created.set(ref);
      ref.attached.subscribe(() => {
        if (this.created() === ref) this.createdOpen.set(true);
      });
      ref.detached.subscribe(() => {
        if (this.created() === ref) this.createdOpen.set(false);
      });
      ref.destroyed.subscribe(() => {
        if (this.created() === ref) this.created.set(null);
      });
    } catch (e) {
      this.error.set(demoErrorText(e));
    }
  }

  openCreated(): void {
    this.error.set('');
    try {
      if (this.created()?.open() === false) this.error.set('Aba cancelada pelo onReject.');
    } catch (e) {
      this.error.set(demoErrorText(e));
    }
  }

  destroyCreated(): void {
    const ref = this.created();
    this.created.set(null);
    this.createdOpen.set(false);
    void ref?.destroy();
  }

  private contentOptions() {
    const state = this.state();
    const origin = state.open.target || this.registry.getDefaultContainer();
    return {
      ...openOptions(state, this.registry.getDefaultContainer()),
      ...(state.open.confirmClose ? { canClose: () => confirm('Fechar esta aba?') } : {}),
      ...(state.open.lockToContainer
        ? {
            canMove: (target: { containerKey: string }) => target.containerKey === origin,
          }
        : {}),
    };
  }

  dismissAll(): void {
    void this.manager.dismissAll();
  }

  private destroyScenarioContents(): void {
    this.destroyCreated();
    for (const ref of this.contents) void ref.destroy();
  }

  /** Applies the state to the registry: body sides, containers of the page and the default. */
  private apply(): void {
    const s = this.state();
    const errors: string[] = [];
    try {
      const bodyJson = JSON.stringify(bodyConfig(s, true));
      if (bodyJson !== this.appliedBody) {
        this.registry.useBodyContainers(bodyConfig(s));
        this.appliedBody = bodyJson;
      }
    } catch (e) {
      errors.push(demoErrorText(e));
    }
    for (const key of CUSTOM_KEYS) {
      const c = s.containers[key];
      try {
        const json = c.enabled ? JSON.stringify(containerOptions(key, c, true)) : null;
        const registered = this.registry.hasContainer(key);
        if (json === (this.applied.get(key) ?? null) && registered === !!json) continue;
        if (json === null) {
          if (registered) this.registry.unregisterContainer(key);
          this.applied.delete(key);
          continue;
        }
        const options = containerOptions(key, c);
        if (registered) this.registry.updateContainerOptions(key, options);
        else this.registry.registerContainer(key, this.hosts[key]().nativeElement, options);
        this.applied.set(key, json);
      } catch (e) {
        errors.push(demoErrorText(e));
      }
    }
    // A default that is no longer enabled goes back to the automatic one.
    if (s.defaultKey && !this.registry.hasContainer(s.defaultKey)) {
      this.state.update((st) => ({ ...st, defaultKey: '' }));
    }
    const defaultKey = this.state().defaultKey;
    this.registry.setDefaultContainer(defaultKey || null);
    this.effectiveDefault.set(this.registry.getDefaultContainer());
    this.error.set(errors.join(' · '));
  }
}
