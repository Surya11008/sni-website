export type BlockType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'todo'
  | 'bullet'
  | 'number'
  | 'toggle'
  | 'callout'
  | 'quote'
  | 'code'
  | 'divider'
  | 'table'
  | 'image';

export interface Block {
  id: string;
  type: BlockType;
  content: string;
  checked?: boolean;
  calloutIcon?: string;
  calloutBg?: string;
  language?: string;
  tableData?: string[][];
  textColor?: string;
  bgColor?: string;
  isExpanded?: boolean;
  imageUrl?: string;
  imageCaption?: string;
}

export type PropertyType =
  | 'title'
  | 'text'
  | 'number'
  | 'select'
  | 'multi-select'
  | 'status'
  | 'date'
  | 'checkbox'
  | 'person'
  | 'url';

export interface DatabaseColumn {
  id: string;
  name: string;
  type: PropertyType;
  width: number;
  calculation?: string; // 'count' | 'count_empty' | 'count_not_empty' | 'sum' | 'avg' | 'percent_checked' | 'unique'
}

export interface DatabaseRecord {
  id: string;
  icon?: string;
  cover?: string;
  cells: Record<string, any>;
  notes?: string;
}

export interface BoardItem {
  id: string;
  title: string;
  description?: string;
  priority?: 'Low' | 'Medium' | 'High';
  tags?: string[];
  dueDate?: string;
}

export interface BoardColumn {
  id: string;
  title: string;
  color: string;
  items: BoardItem[];
}

export type DatabaseViewType = 'table' | 'board' | 'list' | 'gallery';

export interface DatabaseRow {
  id: string;
  title: string;
  status: 'Not started' | 'In progress' | 'Done';
  priority: 'Low' | 'Medium' | 'High';
  tags: string[];
  dueDate?: string;
  cover?: string;
  notes?: string;
}

export interface PageComment {
  id: string;
  author: string;
  content: string;
  createdAt: number;
}

export type PagePropertyType =
  | 'text'
  | 'number'
  | 'select'
  | 'multi-select'
  | 'status'
  | 'priority'
  | 'tags'
  | 'date'
  | 'person'
  | 'files'
  | 'checkbox'
  | 'url'
  | 'email'
  | 'phone'
  | 'formula'
  | 'relation'
  | 'rollup'
  | 'created_time'
  | 'created_by'
  | 'last_edited_time'
  | 'last_edited_by'
  | 'button'
  | 'place'
  | 'id';

export type PropertyVisibility = 'always_show' | 'hide_when_empty' | 'always_hide';

export type NumberFormatType =
  | 'number'
  | 'commas'
  | 'percent'
  | 'USD'
  | 'INR'
  | 'EUR'
  | 'GBP'
  | 'JPY'
  | 'AUD'
  | 'CAD'
  | 'SGD'
  | 'KRW'
  | 'CNY'
  | 'AED'
  | 'BTC';

export type NumberShowAs = 'number' | 'bar' | 'ring';

export type PropertyBarColor =
  | 'green'
  | 'blue'
  | 'red'
  | 'orange'
  | 'yellow'
  | 'purple'
  | 'pink'
  | 'gray';

export interface NumberPropertyConfig {
  format?: NumberFormatType;
  decimals?: 'default' | 0 | 1 | 2 | 3 | 4 | 5;
  showAs?: NumberShowAs;
  color?: PropertyBarColor;
  divideBy?: number;
  showNumber?: boolean;
}

export interface PropertyAutofillConfig {
  mode: 'summarize' | 'translate';
  style?: 'paragraph' | 'bullets' | 'one_liner';
  language?: string;
  instructions?: string;
  triggerCreation?: 'none' | 'any';
  triggerUpdate?: 'none' | 'content' | 'any_prop';
}

export type OptionColorName =
  | 'default'
  | 'gray'
  | 'brown'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'red';

export interface SelectOptionItem {
  id: string;
  name: string;
  color: OptionColorName;
}

export interface StatusOptionItem {
  id: string;
  name: string;
  color: OptionColorName;
  group: 'todo' | 'in_progress' | 'complete';
  isDefault?: boolean;
}

export interface PageProperty {
  id: string;
  name: string;
  type: PagePropertyType;
  value: any;
  visibility?: PropertyVisibility;
  options?: string[];
  optionItems?: SelectOptionItem[];
  sortOrder?: 'manual' | 'alpha' | 'reverse_alpha';
  statusOptions?: StatusOptionItem[];
  statusDisplayAs?: 'select' | 'checkbox';
  numberConfig?: NumberPropertyConfig;
  locked?: boolean;
  autofill?: PropertyAutofillConfig;
}

export interface Page {
  id: string;
  title: string;
  icon: string;
  coverImage: string | null;
  coverPosition?: number;
  parentId: string | null;
  isFavorite: boolean;
  isArchived: boolean;
  viewMode: 'document' | 'board';
  pageMode?: 'document' | 'database';
  activeDatabaseView?: DatabaseViewType;
  properties?: PageProperty[];
  comments?: PageComment[];
  contentJson?: any[];
  blocks: Block[];
  boardColumns?: BoardColumn[];
  databaseRows?: DatabaseRow[];
  databaseColumns?: DatabaseColumn[];
  databaseRecords?: DatabaseRecord[];
  smallText?: boolean;
  fullWidth?: boolean;
  isLocked?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceSettings {
  name: string;
  icon: string;
  darkMode: boolean;
  sidebarOpen: boolean;
  sidebarWidth: number;
  font: 'default' | 'serif' | 'mono';
  fullWidth: boolean;
  smallText: boolean;
}

export interface NotionColor {
  name: string;
  value: string;
  bgValue: string;
  label: string;
}

export const NOTION_COLORS: NotionColor[] = [
  { name: 'default', label: 'Default', value: 'inherit', bgValue: 'transparent' },
  { name: 'gray', label: 'Gray', value: '#787774', bgValue: '#f1f1ef' },
  { name: 'brown', label: 'Brown', value: '#9f6b53', bgValue: '#f4eeee' },
  { name: 'orange', label: 'Orange', value: '#d9730d', bgValue: '#faebdd' },
  { name: 'yellow', label: 'Yellow', value: '#cb912f', bgValue: '#fbf3db' },
  { name: 'green', label: 'Green', value: '#448361', bgValue: '#edf3ec' },
  { name: 'blue', label: 'Blue', value: '#337ea9', bgValue: '#e7f3f8' },
  { name: 'purple', label: 'Purple', value: '#9065b0', bgValue: '#f4f0f7' },
  { name: 'pink', label: 'Pink', value: '#c14c8a', bgValue: '#f9f0f5' },
  { name: 'red', label: 'Red', value: '#d44c47', bgValue: '#fdebec' },
];
