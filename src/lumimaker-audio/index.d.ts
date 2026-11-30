// 由音频技能 install 生成。场景和音频编号写错时类型检查会报错。
export type LmaSceneId = 'title' | 'phone' | 'cinematic' | 'alley' | 'company' | 'drone' | 'finale' | 'takeover' | 'ending';
export type LmaMeId = 'me-drone-fail' | 'me-drone-clear' | 'me-finale-alarm' | 'me-finale-rescue' | 'me-takeover' | 'me-badend';
export type LmaSeId = never;
/** 进入一个场景：按设计切背景音乐和环境音（同一首不会重放；覆盖层不要调用）。 */
export declare function lmaScene(id: LmaSceneId): void;
/** 效果音乐：播放时背景音乐临时调小，结束后恢复。 */
export declare function lmaMe(id: LmaMeId): void;
/** 音效：不影响背景音乐。 */
export declare function lmaSe(id: LmaSeId): void;
/** 接作品原有的声音开关。 */
export declare function lmaSetEnabled(on: boolean): void;
export declare function lmaIsEnabled(): boolean;
export declare function lmaSetVolume(ch: 'bgm' | 'bgs' | 'me' | 'se', v: number): void;
export declare function lmaStopAll(): void;
export declare function lmaState(): { scene: string | null; bgm: string | null; bgs: string | null; wantBgm: string | null; wantBgs: string | null; enabled: boolean; unlocked: boolean; bgmPlayer: unknown; bgsPlayer: unknown; duck: number; me: boolean; seVoices: number; ctx: string };
