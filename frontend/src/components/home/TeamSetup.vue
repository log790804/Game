<script setup>
import { computed, ref } from 'vue'
import { defaultName, MAX_ROUNDS, MAX_SIZE, minRounds, NAME_LENGTH, roundsOf, TEAM_NAMES, TEAMS } from '@/data/tournament'

const props = defineProps({ setup: { type: Object, required: true } })
defineEmits(['start'])
const setup = props.setup
const formRef = ref(null)

const least = computed(() => minRounds(setup))
const rounds = computed(() => roundsOf(setup))
const uneven = computed(() => setup.red.size !== setup.blue.size)

// 按 Enter 跳到下一個名字；中文選字時的 Enter 不算
function next(e) {
  if (e.isComposing) return
  e.preventDefault()
  const list = [...formRef.value.querySelectorAll('input[type=text]')]
  list[list.indexOf(e.target) + 1]?.focus()
}
</script>

<template>
  <form ref="formRef" class="setup px-panel" @submit.prevent="$emit('start')">
    <div class="teams">
      <fieldset v-for="t in TEAMS" :key="t" class="team" :class="`is-${t}`">
        <legend class="sr">{{ TEAM_NAMES[t] }}</legend>
        <div class="team-head">
          <h2>{{ TEAM_NAMES[t] }}</h2>
          <div class="px-stepper">
            <button type="button" class="px-btn small" :disabled="setup[t].size <= 1" :aria-label="`${TEAM_NAMES[t]}減少一人`" @click="setup[t].size -= 1">−</button>
            <output>{{ setup[t].size }}</output>
            <button type="button" class="px-btn small" :disabled="setup[t].size >= MAX_SIZE" :aria-label="`${TEAM_NAMES[t]}增加一人`" @click="setup[t].size += 1">+</button>
            <span>人</span>
          </div>
        </div>
        <ol :class="{ many: setup[t].size > 5 }">
          <li v-for="n in setup[t].size" :key="n">
            <label>
              <span>{{ n }}</span>
              <input v-model="setup[t].names[n - 1]" type="text" :maxlength="NAME_LENGTH" :placeholder="defaultName(t, n - 1)" :aria-label="`${TEAM_NAMES[t]}第 ${n} 位的名字`" autocomplete="off" @keydown.enter="next">
            </label>
          </li>
        </ol>
      </fieldset>
    </div>

    <div class="rounds">
      <h2>比幾局</h2>
      <button type="button" class="px-btn" :class="{ primary: !setup.rounds }" :aria-pressed="!setup.rounds" @click="setup.rounds = 0">全部 {{ MAX_ROUNDS }} 款比完</button>
      <button type="button" class="px-btn" :class="{ primary: setup.rounds }" :aria-pressed="!!setup.rounds" @click="setup.rounds ||= Math.max(least, 7)">自訂局數</button>
      <div v-if="setup.rounds" class="px-stepper">
        <button type="button" class="px-btn small" :disabled="rounds <= least" aria-label="減少一局" @click="setup.rounds = rounds - 1">−</button>
        <output>{{ rounds }}</output>
        <button type="button" class="px-btn small" :disabled="rounds >= MAX_ROUNDS" aria-label="增加一局" @click="setup.rounds = rounds + 1">+</button>
        <span>局</span>
      </div>
      <p>
        <template v-if="setup.rounds">最少 {{ least }} 局，每個人才都能上場一次。</template>
        <template v-else>每個人至少上場一次。</template>
        <template v-if="uneven">人少的那隊會有人多上場幾次。</template>
      </p>
      <button type="submit" class="px-btn primary big">開始競賽</button>
    </div>
  </form>
</template>

<style scoped>
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.teams { display: grid; grid-template-columns: 1fr 1fr; }
.team { min-width: 0; padding: 20px 26px 26px; border: 0; background: var(--deep); }
.team-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
h2 { font: 900 24px/1.2 var(--display); }
.team h2 { font-size: 32px; color: var(--team); }
ol { list-style: none; display: grid; gap: 10px; align-content: start; min-height: 238px; }
ol.many { grid-template-columns: repeat(2, minmax(0, 1fr)); }
label { display: flex; background: var(--well); border: 3px solid var(--ink); }
label:focus-within { border-color: var(--team); }
label span { flex: 0 0 38px; display: grid; place-items: center; font: 900 16px/1 var(--display); color: var(--ink); background: var(--team); }
input { flex: 1; min-width: 0; padding: 8px 12px; font-family: inherit; font-size: 18px; font-weight: 700; line-height: 1.3; color: var(--paper); background: none; border: 0; }
.home-view input:focus-visible { outline: 0; }
input::placeholder { color: #9484bd; font-weight: 400; }
.rounds { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; padding: 22px 26px; border-top: 3px solid var(--ink); }
.rounds p { flex: 1 1 200px; font-size: 15px; color: var(--dim); }
@media (max-width: 860px) {
  .teams { grid-template-columns: minmax(0, 1fr); }
  .team { padding: 16px; }
  ol { min-height: 0; }
  .rounds .big { width: 100%; }
}
</style>
