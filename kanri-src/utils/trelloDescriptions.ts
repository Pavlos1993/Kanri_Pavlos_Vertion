import MarkdownIt from "markdown-it";

const markdown = new MarkdownIt({ html: false, breaks: true, linkify: false });

function plainDescription(html: string) {
  if (!/<[a-z][^>]*>/i.test(html)) return html;
  const template = document.createElement("template");
  template.innerHTML = html.replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6])>/gi, "\n");
  return (template.content.textContent ?? "").replace(/\n$/, "");
}

export function descriptionToMarkdown(html: string) {
  if (!/<[a-z][^>]*>/i.test(html)) return html;
  const template = document.createElement("template");
  template.innerHTML = html;
  if (!template.content.childNodes) return plainDescription(html);
  const write = (node: Node): string => {
    if (node.nodeType === 3) return (node.textContent ?? "").replace(/[\\*`_~\[\]<>]/g, "\\$&");
    if (node.nodeType !== 1) return "";
    const element = node as Element;
    const children = [...node.childNodes].map(write).join("");
    switch (element.tagName.toLowerCase()) {
      case "strong": case "b": return children ? `**${children}**` : "";
      case "em": case "i": return children ? `*${children}*` : "";
      case "s": case "strike": return children ? `~~${children}~~` : "";
      case "br": return "\n";
      case "code": return `\`${node.textContent?.replaceAll("`", "\\`") ?? ""}\``;
      case "pre": return `\n\n\`\`\`\n${node.textContent ?? ""}\n\`\`\`\n\n`;
      case "blockquote": return children.trim().split("\n").map((line) => `> ${line}`).join("\n") + "\n\n";
      case "li": {
        const first = element.parentElement?.tagName === "OL" ? "1." : "-";
        return `${first} ${children.trim().replace(/\n/g, "\n   ")}\n`;
      }
      case "ul": case "ol": return `\n${children}\n`;
      case "p": case "div": return `${children}\n\n`;
      case "a": case "img": {
        const image = element.tagName.toLowerCase() === "img";
        const url = element.getAttribute(image ? "src" : "href") ?? "";
        const label = image ? (element.getAttribute("alt") ?? "").replace(/[\[\]]/g, "\\$&") : children;
        if (!/^https?:\/\/[^\s<>]+$/i.test(url)) return label;
        return `${image ? "!" : ""}[${label}](<${url}>)`;
      }
      default: {
        const heading = /^H([1-6])$/i.exec(element.tagName);
        return heading ? `${"#".repeat(Number(heading[1]))} ${children}\n\n` : children;
      }
    }
  };
  return [...template.content.childNodes].map(write).join("").trimEnd();
}

export function renderTrelloDescription(value: string) {
  return markdown.render(value);
}

export { plainDescription };
