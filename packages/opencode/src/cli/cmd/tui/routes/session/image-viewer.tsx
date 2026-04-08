import { RGBA } from "@opentui/core"
import { Portal, useKeyboard, useRenderer, useTerminalDimensions } from "@opentui/solid"
import { useTheme } from "@tui/context/theme"
import { createMemo, createSignal, onCleanup, onMount, Show } from "solid-js"
import { TerminalImage } from "../../util/terminal-image"
import { OutputGuard } from "../../util/output-guard"
import { TerminalImageRender } from "../../util/terminal-image-render"

export function ImageViewer(props: {
  file: {
    mime: string
    filename?: string
    url: string
  }
  policy?: TerminalImage.Policy
  onClose: () => void
}) {
  const renderer = useRenderer()
  const dimensions = useTerminalDimensions()
  const { theme } = useTheme()
  const [err, setErr] = createSignal<string>()
  const info = createMemo(() => {
    return TerminalImage.detect({
      caps: renderer.capabilities,
      policy: props.policy,
    })
  })

  let live = false
  let dead = false
  let guard: ReturnType<typeof OutputGuard.start> | undefined
  let requestRender: typeof renderer.requestRender | undefined

  function lock() {
    if (requestRender) return
    requestRender = renderer.requestRender.bind(renderer)
    renderer.requestRender = () => {}
  }

  function unlock() {
    if (!requestRender) return
    renderer.requestRender = requestRender
    requestRender = undefined
  }

  function restore() {
    const flush = !!live
    if (live) {
      live = false
      TerminalImageRender.clear({ mode: info().mode, out: guard?.out })
    }
    guard?.stop(flush)
    guard = undefined
    unlock()
    renderer.currentRenderBuffer.clear()
    renderer.start()
    renderer.requestRender()
  }

  const close = () => {
    restore()
    props.onClose()
  }

  useKeyboard((evt) => {
    evt.preventDefault()
    evt.stopPropagation()
    if (evt.name !== "escape" && evt.name !== "q" && !(evt.ctrl && evt.name === "c")) return
    close()
  })

  onMount(() => {
    const run = async () => {
      if (!TerminalImageRender.supports({ mode: info().mode, mime: props.file.mime })) {
        setErr(`Preview unavailable: ${info().reason} (${props.file.mime})`)
        return
      }

      renderer.requestRender()
      await Promise.race([renderer.idle(), new Promise((resolve) => setTimeout(resolve, 32))])
      if (dead) return

      guard = OutputGuard.start()
      lock()
      renderer.pause()
      const ok = TerminalImageRender.show({
        mode: info().mode,
        mime: props.file.mime,
        name: props.file.filename,
        out: guard.out,
        url: props.file.url,
      })

      if (ok) {
        guard.out.write(`\n\n${props.file.filename ?? "image"}\nPress q or esc to return...\n`)
        live = true
        return
      }

      guard.stop(false)
      guard = undefined
      unlock()
      renderer.start()
      renderer.requestRender()
      setErr(`Preview unavailable: ${info().mode} (${props.file.mime})`)
    }

    run().catch(() => {
      setErr("Preview failed")
    })
  })

  onCleanup(() => {
    dead = true
    restore()
  })

  return (
    <Portal>
      <box
        position="absolute"
        top={0}
        left={0}
        right={0}
        bottom={0}
        zIndex={4000}
        backgroundColor={RGBA.fromInts(0, 0, 0, 180)}
        alignItems="center"
        justifyContent="center"
      >
        <box width={Math.min(72, dimensions().width - 4)} backgroundColor={theme.backgroundPanel} padding={1}>
          <box flexDirection="column" gap={1}>
            <text fg={theme.text}>Image Preview</text>
            <Show when={err()} fallback={<text fg={theme.textMuted}>Loading preview...</text>}>
              {(msg) => <text fg={theme.textMuted}>{msg()}</text>}
            </Show>
            <text fg={theme.textMuted}>esc/q close</text>
          </box>
        </box>
      </box>
    </Portal>
  )
}
