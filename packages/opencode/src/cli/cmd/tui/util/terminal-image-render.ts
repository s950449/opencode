import { Buffer } from "node:buffer"
import { basename } from "node:path"
import { TerminalImage } from "./terminal-image"

export namespace TerminalImageRender {
  export type Out = Pick<NodeJS.WriteStream, "write" | "columns">

  export type Input = {
    mode: TerminalImage.Mode
    mime?: string
    url: string
    name?: string
    out?: Out
    stdin?: NodeJS.ReadStream
    env?: NodeJS.ProcessEnv
    cols?: number
  }

  export type Result = {
    ok: boolean
    reason?: string
  }

  type IO = {
    out?: Out
    env?: NodeJS.ProcessEnv
  }

  export function parse(url: string) {
    const m = url.match(/^data:([^;,]+);base64,(.*)$/)
    if (!m) return
    return {
      mime: m[1],
      data: m[2],
    }
  }

  function chunk(text: string, size = 4096) {
    const out: string[] = []
    for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size))
    return out
  }

  function wrap(seq: string, env: NodeJS.ProcessEnv) {
    if (env["TMUX"] || env["STY"]) return `\x1bPtmux;\x1b${seq}\x1b\\`
    return seq
  }

  function out(input?: IO) {
    return input?.out ?? process.stdout
  }

  function env(input?: IO) {
    return input?.env ?? process.env
  }

  export function supports(input: { mode: TerminalImage.Mode; mime: string }) {
    if (!input.mime.startsWith("image/")) return false
    if (input.mode === "kitty") return input.mime === "image/png"
    if (input.mode === "iterm1337") return true
    return false
  }

  export function sequence(input: Input) {
    const part = parse(input.url)
    if (!part) return
    const name = basename(input.name ?? "image")
    if (input.mode === "kitty") {
      if (part.mime !== "image/png") return
      const list = chunk(part.data)
      if (list.length === 0) return
      return list
        .map((item, idx) => {
          const meta =
            idx === 0 ? `a=T,f=100,m=${idx === list.length - 1 ? 0 : 1}` : `m=${idx === list.length - 1 ? 0 : 1}`
          return `\x1b_G${meta};${item}\x1b\\`
        })
        .join("")
    }

    if (input.mode === "iterm1337") {
      const cols = Math.max(20, Math.min(100, (input.cols ?? input.out?.columns ?? process.stdout.columns ?? 80) - 4))
      const file = Buffer.from(name).toString("base64")
      const size = Buffer.from(part.data, "base64").length
      return `\x1b]1337;File=inline=1;size=${size};width=${cols};preserveAspectRatio=1;name=${file}:${part.data}\x07`
    }

    return
  }

  export function render(input: Input) {
    const seq = sequence(input)
    if (!seq) return false
    out(input).write(wrap(seq, env(input)))
    return true
  }

  export function show(input: Input) {
    erase(input)
    out(input).write("\x1b[?25l\x1b[H\x1b[2J\x1b[3J")
    return render(input)
  }

  export function erase(input: Pick<Input, "mode" | "out" | "env">) {
    if (input.mode === "kitty") {
      out(input).write(wrap("\x1b_Ga=d,d=A\x1b\\", env(input)))
    }
  }

  export function clear(input: Pick<Input, "mode" | "out" | "env">) {
    erase(input)
    out(input).write("\x1b[H\x1b[2J\x1b[3J\x1b[?25h")
  }
}
