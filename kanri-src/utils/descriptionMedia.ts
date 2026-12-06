import { mergeAttributes, Node } from "@tiptap/core";

export const descriptionImageTypes = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const imageSource = /^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/i;

export const DescriptionImage = Node.create({
  name: "descriptionImage",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return { src: { default: "" }, alt: { default: "" } };
  },
  parseHTML() {
    return [{
      tag: "img[src]",
      getAttrs: (element) => imageSource.test(element.getAttribute("src") || "") ? null : false,
    }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["img", mergeAttributes(HTMLAttributes, { class: "kanri-description-image" })];
  },
});

export function descriptionAttachment(open: (id: string) => void) {
  return Node.create({
    name: "descriptionAttachment",
    inline: true,
    group: "inline",
    atom: true,
    addAttributes() {
      return {
        attachmentId: {
          default: "",
          parseHTML: (element) => element.getAttribute("data-attachment-id"),
          renderHTML: ({ attachmentId }) => ({ "data-attachment-id": attachmentId }),
        },
        name: {
          default: "",
          parseHTML: (element) => element.textContent || "",
          rendered: false,
        },
      };
    },
    parseHTML() {
      return [{ tag: "span[data-attachment-id]" }];
    },
    renderHTML({ node, HTMLAttributes }) {
      return ["span", HTMLAttributes, node.attrs.name];
    },
    addNodeView() {
      return ({ node }) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "kanri-description-file";
        button.contentEditable = "false";
        button.textContent = node.attrs.name;
        button.setAttribute("aria-label", `Open attachment ${node.attrs.name}`);
        button.addEventListener("click", () => open(node.attrs.attachmentId));
        return { dom: button, stopEvent: () => true };
      };
    },
  });
}
