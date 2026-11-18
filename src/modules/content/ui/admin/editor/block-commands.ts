import {
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListTodo,
  Quote,
  Code2,
  Table,
  Image,
  Film,
  Music2,
  Globe2,
  Minus,
  MessageSquare,
  ChevronsUpDown,
  Sparkles,
  Workflow,
} from "lucide-react";

export const blockCommands = [
  { key: "heading", icon: Heading2, keywords: "heading title h2 标题" },
  { key: "subheading", icon: Heading3, keywords: "heading h3 子标题" },
  { key: "bullet", icon: List, keywords: "bullet list ul 列表" },
  { key: "ordered", icon: ListOrdered, keywords: "ordered list ol 数字" },
  { key: "tasks", icon: ListTodo, keywords: "task todo checkbox 待办" },
  { key: "quote", icon: Quote, keywords: "quote blockquote 引用" },
  { key: "callout", icon: MessageSquare, keywords: "callout note 提示" },
  {
    key: "details",
    icon: ChevronsUpDown,
    keywords: "details collapse disclosure 折叠 展开",
  },
  { key: "code", icon: Code2, keywords: "code block 代码" },
  { key: "divider", icon: Minus, keywords: "divider hr 分割线" },
  { key: "table", icon: Table, keywords: "table 表格" },
  { key: "image", icon: Image, keywords: "image picture photo 图片" },
  {
    key: "diagram",
    icon: Workflow,
    keywords: "diagram flow chart sketch 手绘 图表 流程图",
  },
  {
    key: "web",
    icon: Globe2,
    keywords: "web link bookmark url 网页 链接 网址",
  },
  { key: "movie", icon: Film, keywords: "movie film video 电影" },
  { key: "music", icon: Music2, keywords: "music audio 音乐" },
  { key: "ai", icon: Sparkles, keywords: "ai write assistant 写作 润色 续写" },
] as const;
export type BlockCommand = (typeof blockCommands)[number]["key"];

export function slashCommandBeforeCaret(text: string) {
  if (/\w+:\/\/\S*$/.test(text)) return null;
  return /(?<![:/])\/([\p{L}\p{N}_ -]{0,40})$/u.exec(text);
}

export function searchBlockCommands(
  query: string,
  hasWritingAssistant: boolean,
  label: (key: BlockCommand) => string,
) {
  const term = query.toLocaleLowerCase();
  return blockCommands.filter((item) => {
    if (term === "ai" && hasWritingAssistant) return item.key === "ai";
    return (
      (item.key !== "ai" || hasWritingAssistant) &&
      `${label(item.key)} ${item.keywords}`.toLocaleLowerCase().includes(term)
    );
  });
}
