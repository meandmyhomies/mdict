/**
 * Library API Module
 * 
 * Handles all library and group management operations.
 * Extracted from AppContext for better modularity.
 * 
 * Following best practices:
 * - Single responsibility (library operations only)
 * - Clean API boundary
 * - Reusable across components
 */

import { invoke } from '@tauri-apps/api/core';
import { MdxProfile } from '../types';

/**
 * Create a new dictionary group
 */
export const createDictGroup = async (groupName: string): Promise<number> => {
  return await invoke('library_create_dict_group', { groupName });
};

/**
 * Delete a dictionary group
 */
export const deleteDictGroup = async (groupId: number): Promise<void> => {
  await invoke('library_delete_dict_group', { groupId });
};

/** The groups that grouping by folder would make in one dictionary folder */
export interface FolderGroupPreview {
  folder: string;
  /** Levels to go down now, null when the folder is not grouped */
  depth: number | null;
  /** Groups for every possible depth, starting with 0 */
  levels: { title: string; count: number }[][];
}

export const previewFolderGroups = async (): Promise<FolderGroupPreview[]> => {
  return await invoke('library_preview_folder_groups');
};

/**
 * Group the dictionaries by folder, with the number of levels to go down by dictionary folder
 */
export const setFolderGroupDepths = async (depths: Record<string, number>): Promise<void> => {
  await invoke('library_set_folder_group_depths', { depths });
};

/**
 * Rename a dictionary group
 */
export const renameDictGroup = async (groupId: number, newName: string): Promise<void> => {
  await invoke('library_rename_dict_group', { groupId, newName });
};

/**
 * Refresh library from disk
 */
export const refreshLibrary = async (): Promise<void> => {
  await invoke('library_refresh_library');
};

/**
 * Get group for a given group_id
 */
export const getGroup = async (groupId: number): Promise<MdxProfile> => {
  return await invoke('library_get_group', { groupId });
};

/**
 * Get profile for a given group_id and profile_id
 */
export const getProfile = async (groupId: number, profileId: number): Promise<MdxProfile> => {
  return await invoke('library_get_profile', { groupId, profileId });
};

/**
 * Get the titles written in the open dictionaries, by profile id, without those that have none
 */
export const getHeaderTitles = async (): Promise<Record<number, string>> => {
  const titles: Record<number, string> = await invoke('library_get_header_titles');
  // Titles are stored as HTML, often escaped twice (&amp;)
  const parser = new DOMParser();
  const entries = Object.entries(titles)
    .map(([id, title]) => [id, parser.parseFromString(title, 'text/html').body.textContent?.trim()])
    .filter(([, title]) => title);
  return Object.fromEntries(entries);
};

/**
 * List all groups
 */
export const listGroups = async (): Promise<MdxProfile[]> => {
  return await invoke('library_list_groups');
};

/**
 * Update profile disabled status in a group
 */
export const updateProfileDisabledStatus = async (
  parentGroupId: number,
  profileId: number,
  disabled: boolean
): Promise<void> => {
  await invoke('library_update_profile_disabled_status', {
    parentGroupId,
    profileId,
    disabled,
  });
};

/**
 * Adjust profile order within a group
 */
export const adjustProfileOrder = async (
  parentGroupId: number,
  profileId: number,
  newIndex: number
): Promise<void> => {
  await invoke('library_adjust_profile_order', {
    parentGroupId,
    profileId,
    newIndex,
  });
};

/**
 * Adjust group order
 */
export const adjustGroupOrder = async (groupId: number, newIndex: number): Promise<void> => {
  await invoke('library_adjust_group_order', { groupId, newIndex });
};

/**
 * Open main database with the given profile
 */
export const openMainDatabase = async (profileId: number): Promise<void> => {
  await invoke('library_open_main_database', { profileId });
};

/**
 * Get current main profile ID
 */
export const getCurrentMainProfileId = async (): Promise<number> => {
  return await invoke('library_get_current_main_profile_id');
};

/**
 * Get main database profile
 */
export const getMainDbProfile = async (): Promise<MdxProfile | null> => {
  return await invoke('library_get_main_db_profile');
};

// Export types from ConvertDBDialog
export type { CollationOptions, ConvertOptions } from '../components/ConvertDBDialog';

/**
 * Result of database conversion
 */
export interface ConversionResult {
  newMdxPath: string;
  newMddPath?: string;
}

/**
 * Convert MDX/MDD files to new format
 */
export const convertFile = async (
  profileId: number,
  collationLocale: string,
  removeOldFiles: boolean = true
): Promise<ConversionResult> => {
  return await invoke('library_convert_db', { profileId, collationLocale, removeOldFiles });
};

/**
 * Create fulltext search index
 */
export const createFtsIndex = async (mdxFilePath: string): Promise<void> => {
  await invoke('library_create_fts_index', { mdxFilePath });
};

/**
 * Cancel ongoing conversion
 */
export const cancelConversion = async (): Promise<void> => {
  await invoke('library_cancel_conversion');
};

