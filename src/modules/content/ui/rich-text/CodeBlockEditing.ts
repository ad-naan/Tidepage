import { Extension } from "@tiptap/core";
import type { Node as DocumentNode } from "@tiptap/pm/model";
import {
  TextSelection,
  AllSelection,
  type Transaction,
} from "@tiptap/pm/state";

// ProseMirror fits a block into the surrounding structure. Move the caret
// back inside that block instead of leaving it in the following paragraph.
export function replaceWithTextBlock(tr: Transaction, block: DocumentNode) {
  tr.replaceSelectionWith(block, false);
  let caret: number | undefined;
  tr.steps
    .at(-1)
    ?.getMap()
    .forEach((_oldFrom, _oldTo, from, to) => {
      tr.doc.nodesBetween(from, to, (node, pos) => {
        if (node === block) caret = pos + 1 + node.content.size;
      });
    });
  if (caret !== undefined) tr.setSelection(TextSelection.create(tr.doc, caret));
  return tr;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    codeBlockEditing: {
      insertCodeBlock: () => ReturnType;
      continueAfterCode: () => ReturnType;
    };
  }
}

export const CodeBlockEditing = Extension.create({
  name: "codeBlockEditing",
  priority: 1100,
  addCommands() {
    return {
      insertCodeBlock:
        () =>
        ({ state, tr, dispatch, commands }) => {
          const { selection, schema } = state;
          if (!(
            selection instanceof TextSelection ||
            selection instanceof AllSelection
          ))
            return false;
          const { from, to, $from, $to } = selection;
          if (
            $from.sameParent($to) &&
            $from.parent.type === schema.nodes.codeBlock
          )
            return commands.continueAfterCode();
          let hasEmbed = false;
          state.doc.nodesBetween(from, to, (node) => {
            if (node.isAtom && !node.isText && node.type.name !== "hardBreak")
              hasEmbed = true;
          });
          if (hasEmbed) return false;
          if (dispatch) {
            const text = state.doc.textBetween(from, to, "\n", "\n");
            const block = schema.nodes.codeBlock.create(
              null,
              text ? schema.text(text) : null,
            );
            replaceWithTextBlock(tr, block).scrollIntoView();
          }
          return true;
        },
      continueAfterCode:
        () =>
        ({ state, tr, dispatch, commands }) => {
          const { $head } = state.selection;
          if ($head.parent.type !== state.schema.nodes.codeBlock) return false;
          const after = $head.after();
          if (state.doc.nodeAt(after)?.type !== state.schema.nodes.paragraph)
            return commands.exitCode();
          if (dispatch)
            tr.setSelection(
              TextSelection.create(tr.doc, after + 1),
            ).scrollIntoView();
          return true;
        },
    };
  },
  addKeyboardShortcuts() {
    return {
      "Mod-Alt-c": () => this.editor.commands.insertCodeBlock(),
      "Mod-Enter": () => this.editor.commands.continueAfterCode(),
    };
  },
});
