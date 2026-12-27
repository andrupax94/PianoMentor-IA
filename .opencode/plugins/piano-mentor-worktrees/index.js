import { Plugin } from "@opencode/plugin"
import { createPianoWorktreeStrategy } from "./strategy.js"

export default Plugin.define({
  id: "piano-mentor.worktrees",
  async setup(ctx) {
    const strategy = createPianoWorktreeStrategy()
    await ctx.worktree.transform((editor) => {
      editor.add(strategy)
    })
  },
})
