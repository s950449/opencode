import type { TuiPlugin, TuiPluginApi, TuiPluginModule } from "@opencode-ai/plugin/tui"
import { For, createEffect, createMemo, createSignal, onCleanup } from "solid-js"

const id = "internal:sidebar-buddy"
const key = "sidebar_buddy_pet"

type Pet = {
  id: string
  name: string
  idle: string[][]
  working: string[][]
  retry: string[][]
}

const pets: Pet[] = [
  {
    id: "cat",
    name: "Cat",
    idle: [
      [" (=^.^=)", " (     )", "  (___)"],
      [" (= -.-=)", " (     )", "  (___)"],
    ],
    working: [
      [" (=^.^=)", " _(   ) ", "  (___)"],
      [" (=^.^=)", " (   )_ ", "  (___)"],
    ],
    retry: [[" (= -.-=)", " (  z  )", "  (___)"]],
  },
  {
    id: "owl",
    name: "Owl",
    idle: [
      [" ,_, ", "(o,o)", "<(   )>"],
      [" ,_, ", "(-,-)", "<(   )>"],
    ],
    working: [
      [" ,_, ", "(o,o)", "<(._.)>"],
      [" ,_, ", "(o,o)", "<(^.^)>"],
    ],
    retry: [[" ,_, ", "(@,@)", "<(   )>"]],
  },
  {
    id: "blob",
    name: "Blob",
    idle: [
      ["  ___  ", " (o o) ", " (___) "],
      ["  ___  ", " (- -) ", " (___) "],
    ],
    working: [
      ["  ___  ", " (o o)_", " (___) "],
      ["  ___  ", "_(o o) ", " (___) "],
    ],
    retry: [["  ___  ", " (~ ~) ", " (___) "]],
  },
  {
    id: "bunny",
    name: "Bunny",
    idle: [
      [" ('.') ", " (   ) ", " (___) "],
      [" (-.-) ", " (   ) ", " (___) "],
    ],
    working: [
      [" ('.') ", " _( )  ", " (___) "],
      [" ('.') ", "  ( )_ ", " (___) "],
    ],
    retry: [[" (@.@) ", " ( z ) ", " (___) "]],
  },
]

function pick(input: string) {
  const hit = pets.findIndex((item) => item.id === input)
  if (hit === -1) return 0
  return hit
}

function tint(api: TuiPluginApi, mood: "idle" | "working" | "retry") {
  const theme = api.theme.current
  if (mood === "working") return theme.primary
  if (mood === "retry") return theme.warning
  return theme.textMuted
}

function View(props: { api: TuiPluginApi; session_id: string }) {
  const [pet, setPet] = createSignal(pick(props.api.kv.get(key, "cat")))
  const [step, setStep] = createSignal(0)
  const theme = () => props.api.theme.current
  const mood = createMemo<"idle" | "working" | "retry">(() => {
    const state = props.api.state.session.status(props.session_id)
    if (state?.type === "busy") return "working"
    if (state?.type === "retry") return "retry"
    return "idle"
  })
  const art = createMemo(() => pets[pet()]![mood()])
  const lines = createMemo(() => art()[step() % art().length] ?? art()[0] ?? [])
  const note = createMemo(() => {
    const value = mood()
    if (value === "working") return "watching the session"
    if (value === "retry") return "trying again"
    return "hanging around"
  })

  const next = () => {
    const value = (pet() + 1) % pets.length
    setPet(value)
    setStep(0)
    props.api.kv.set(key, pets[value]!.id)
  }

  createEffect(() => {
    pet()
    mood()
    setStep(0)
  })

  createEffect(() => {
    const ms = mood() === "working" ? 700 : mood() === "retry" ? 950 : 1200
    const timer = setInterval(() => {
      setStep((value) => value + 1)
    }, ms)
    onCleanup(() => clearInterval(timer))
  })

  return (
    <box
      backgroundColor={theme().backgroundElement}
      paddingTop={1}
      paddingBottom={1}
      paddingLeft={2}
      paddingRight={2}
      gap={1}
      onMouseDown={next}
    >
      <box flexDirection="row" justifyContent="space-between" gap={1}>
        <text fg={theme().text}>
          <b>Buddy</b>
        </text>
        <text fg={theme().textMuted}>{pets[pet()]!.name}</text>
      </box>
      <box>
        <For each={lines()}>
          {(item) => (
            <text fg={tint(props.api, mood())} wrapMode="none">
              {item}
            </text>
          )}
        </For>
      </box>
      <text fg={theme().textMuted}>
        {note()} · {mood()}
      </text>
      <text fg={theme().textMuted}>click to swap pet</text>
    </box>
  )
}

const tui: TuiPlugin = async (api) => {
  api.slots.register({
    order: 50,
    slots: {
      sidebar_content(_ctx, props) {
        return <View api={api} session_id={props.session_id} />
      },
    },
  })
}

const plugin: TuiPluginModule & { id: string } = {
  id,
  tui,
}

export default plugin
