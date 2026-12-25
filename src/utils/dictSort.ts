import { MdxGroupIndex, MdxProfile } from '../types';
import { DictSort } from '../store/useSettingsStore';

/** What the dictionaries of an entry are sorted by and listed with */
export interface DictInfo {
  title: string;     // written in the dictionary, else the file name
  fileName: string;  // without .mdx
  path: string;
  entry: string;     // the headword as this dictionary writes it
  size?: number;     // bytes, only when sorted by size
}

const collator = new Intl.Collator(undefined, { numeric: true });

export function getDictPath(profile?: MdxProfile): string {
  if (!profile?.url) return '';
  let path = profile.url;
  try {
    path = decodeURIComponent(path);
  } catch {
    // a bare % in the name: keep it as it is
  }
  // file:///C:/a.mdx, file://server/share/a.mdx, file:///home/a.mdx
  const windows = /^file:\/\/\/[A-Za-z]:/.test(path) || /^file:\/\/[^/]/.test(path);
  path = path.replace(/^file:\/\/\/(?=[A-Za-z]:)/, '').replace(/^file:\/\/(?=\/)/, '').replace(/^file:/, '');
  return windows ? path.replace(/\//g, '\\') : path;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Equal ones stay in library order */
export function sortGroups(groups: MdxGroupIndex[], sort: DictSort, info: (group: MdxGroupIndex) => DictInfo): MdxGroupIndex[] {
  if (sort.by === 'library') return sort.descending ? [...groups].reverse() : groups;
  const by = sort.by;
  const direction = sort.descending ? -1 : 1;
  return groups
    .map((group) => ({ group, info: info(group) }))
    .sort((a, b) => direction * (by === 'size'
      ? (a.info.size ?? 0) - (b.info.size ?? 0)
      : collator.compare(a.info[by], b.info[by])))
    .map(({ group }) => group);
}
