/** 三级子赛道 */
export interface TrackL3 {
  id: string;
  name: string;
  color: string;
}

/** 四级子赛道，即赛道下的小组 */
export interface TrackGroup {
  id: string;
  l3Id: string;
  name: string;
  color: string;
}

export interface Person {
  id: string;
  name: string;
  /** 一个人可属多个组，名单按人合并只算一次 */
  groupIds: string[];
  department: string;
  /** 企业邮箱；为空表示邮箱待核对，发布后无法通知 */
  email: string | null;
  /** 已解析并缓存的飞书 open_id，未解析过为 null */
  openId: string | null;
}
