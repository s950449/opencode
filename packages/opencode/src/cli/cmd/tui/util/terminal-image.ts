export namespace TerminalImage {
  export type Mode = "none" | "kitty" | "sixel" | "iterm1337"
  export type Policy = "auto" | "off" | "force_ascii"
  export type Info = {
    mode: Mode
    reason: string
  }

  function rec(input: unknown): input is Record<string, unknown> {
    return typeof input === "object" && input !== null
  }

  export function detect(input: { caps: unknown; env?: NodeJS.ProcessEnv; policy?: Policy }): Info {
    if (input.policy === "off") {
      return {
        mode: "none",
        reason: "disabled",
      }
    }

    if (input.policy === "force_ascii") {
      return {
        mode: "none",
        reason: "ascii",
      }
    }

    const env = input.env ?? process.env
    if (env["TMUX"] || env["STY"]) {
      return {
        mode: "none",
        reason: "multiplexer",
      }
    }

    const caps = rec(input.caps) ? input.caps : {}
    if (caps["kitty_graphics"] === true) {
      return {
        mode: "kitty",
        reason: "kitty_graphics",
      }
    }

    if (caps["sixel"] === true) {
      return {
        mode: "sixel",
        reason: "sixel",
      }
    }

    const term = env["TERM_PROGRAM"]
    if (term === "iTerm.app" || term === "WezTerm") {
      return {
        mode: "iterm1337",
        reason: "osc1337",
      }
    }

    return {
      mode: "none",
      reason: "unsupported",
    }
  }
}
