import type { RosterEntryDto } from '@shared/api.interface';

import type { Person, TrackGroup, TrackL3 } from '../types';

const TRACK_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
];

export interface GroupSelection {
  total: number;
  selected: number;
  state: 'all' | 'partial' | 'none';
}

export interface TrackCount {
  id: string;
  name: string;
  color: string;
  count: number;
}

export interface NameMatchResult {
  added: Person[];
  already: Person[];
  ambiguous: { name: string; candidates: Person[] }[];
  notFound: string[];
  totalParsed: number;
}

export interface RosterIndex {
  l3s: TrackL3[];
  groups: TrackGroup[];
  people: Person[];
  getGroupMembers: (groupId: string) => Person[];
  getGroupMemberIds: (groupId: string) => string[];
  getPeopleByIds: (personIds: string[]) => Person[];
  getPersonGroups: (person: Person) => TrackGroup[];
  getPersonGroupNames: (person: Person) => string[];
  getL3MemberIds: (l3Id: string) => string[];
  getL3GroupIds: (l3Id: string) => string[];
  getGroupSelection: (groupId: string, selectedIds: Set<string>) => GroupSelection;
  getPanelGroups: (activeL3Ids: string[], selectedIds: Set<string>) => TrackGroup[];
  getTrackCounts: (selectedPeople: Person[], activeL3Ids: string[]) => TrackCount[];
  matchNames: (raw: string, selectedIds: string[]) => NameMatchResult;
}

const NAME_SPLITTER = /[\s,，、;；\n\r\t]+/;

export const buildRosterIndex = (entries: RosterEntryDto[]): RosterIndex => {
  const sorted = [...entries].sort(
    (a: RosterEntryDto, b: RosterEntryDto) => a.sortOrder - b.sortOrder,
  );
  const l3s: TrackL3[] = [];
  const l3Index = new Map<string, TrackL3>();
  const groups: TrackGroup[] = [];
  const groupIndex = new Map<string, TrackGroup>();
  const people: Person[] = [];
  const personIndex = new Map<string, Person>();
  const groupMembers = new Map<string, Person[]>();

  sorted.forEach((entry: RosterEntryDto) => {
    let l3 = l3Index.get(entry.trackL3Id);
    if (!l3) {
      l3 = {
        id: entry.trackL3Id,
        name: entry.trackL3Name,
        color: TRACK_COLORS[l3s.length % TRACK_COLORS.length],
      };
      l3Index.set(l3.id, l3);
      l3s.push(l3);
    }

    let group = groupIndex.get(entry.trackGroupId);
    if (!group) {
      group = {
        id: entry.trackGroupId,
        l3Id: entry.trackL3Id,
        name: entry.trackGroupName,
        color: l3.color,
      };
      groupIndex.set(group.id, group);
      groups.push(group);
      groupMembers.set(group.id, []);
    }

    let person = personIndex.get(entry.personKey);
    if (!person) {
      person = {
        id: entry.personKey,
        name: entry.name,
        groupIds: [],
        department: entry.department,
        email: entry.email,
        openId: entry.openId,
      };
      personIndex.set(person.id, person);
      people.push(person);
    }
    if (!person.groupIds.includes(group.id)) {
      person.groupIds.push(group.id);
    }
    const members = groupMembers.get(group.id);
    if (members && !members.includes(person)) {
      members.push(person);
    }
  });

  const getGroupMembers = (groupId: string): Person[] =>
    groupMembers.get(groupId) ?? [];

  const getPersonGroups = (person: Person): TrackGroup[] =>
    person.groupIds.flatMap((groupId: string) => {
      const group = groupIndex.get(groupId);
      return group ? [group] : [];
    });

  const getGroupSelection = (
    groupId: string,
    selectedIds: Set<string>,
  ): GroupSelection => {
    const members = getGroupMembers(groupId);
    const selected = members.filter((person: Person) =>
      selectedIds.has(person.id),
    ).length;
    const state: GroupSelection['state'] =
      selected === 0 ? 'none' : selected === members.length ? 'all' : 'partial';
    return { total: members.length, selected, state };
  };

  return {
    l3s,
    groups,
    people,
    getGroupMembers,
    getGroupMemberIds: (groupId: string): string[] =>
      getGroupMembers(groupId).map((person: Person) => person.id),
    getPeopleByIds: (personIds: string[]): Person[] =>
      personIds.flatMap((personId: string) => {
        const person = personIndex.get(personId);
        return person ? [person] : [];
      }),
    getPersonGroups,
    getPersonGroupNames: (person: Person): string[] =>
      getPersonGroups(person).map((group: TrackGroup) => group.name),
    getL3MemberIds: (l3Id: string): string[] =>
      people
        .filter((person: Person) =>
          getPersonGroups(person).some((group: TrackGroup) => group.l3Id === l3Id),
        )
        .map((person: Person) => person.id),
    getL3GroupIds: (l3Id: string): string[] =>
      groups
        .filter((group: TrackGroup) => group.l3Id === l3Id)
        .map((group: TrackGroup) => group.id),
    getGroupSelection,
    getPanelGroups: (
      activeL3Ids: string[],
      selectedIds: Set<string>,
    ): TrackGroup[] =>
      groups.filter(
        (group: TrackGroup) =>
          activeL3Ids.includes(group.l3Id) &&
          getGroupMembers(group.id).some((person: Person) =>
            selectedIds.has(person.id),
          ),
      ),
    getTrackCounts: (
      selectedPeople: Person[],
      activeL3Ids: string[],
    ): TrackCount[] => {
      const counts = new Map<string, number>(
        l3s.map((track: TrackL3) => [track.id, 0]),
      );
      selectedPeople.forEach((person: Person) => {
        const personGroups = getPersonGroups(person);
        const primary =
          personGroups.find((group: TrackGroup) =>
            activeL3Ids.includes(group.l3Id),
          ) ?? personGroups[0];
        if (!primary) return;
        counts.set(primary.l3Id, (counts.get(primary.l3Id) ?? 0) + 1);
      });
      return l3s
        .filter((track: TrackL3) => (counts.get(track.id) ?? 0) > 0)
        .map((track: TrackL3) => ({
          id: track.id,
          name: track.name,
          color: track.color,
          count: counts.get(track.id) ?? 0,
        }));
    },
    matchNames: (raw: string, selectedIds: string[]): NameMatchResult => {
      const tokens = Array.from(
        new Set(
          raw
            .split(NAME_SPLITTER)
            .map((token: string) => token.trim())
            .filter(Boolean),
        ),
      );
      const result: NameMatchResult = {
        added: [],
        already: [],
        ambiguous: [],
        notFound: [],
        totalParsed: tokens.length,
      };

      tokens.forEach((token: string) => {
        const candidates = people.filter(
          (person: Person) => person.name === token,
        );
        if (candidates.length === 0) {
          result.notFound.push(token);
          return;
        }
        if (candidates.length > 1) {
          result.ambiguous.push({ name: token, candidates });
          return;
        }
        const person = candidates[0];
        if (selectedIds.includes(person.id)) {
          result.already.push(person);
        } else {
          result.added.push(person);
        }
      });

      return result;
    },
  };
};
