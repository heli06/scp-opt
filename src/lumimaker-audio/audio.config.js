// 由音频技能 install 生成。中间 TUNING 块里的音量、淡入淡出、留白、单个音频音量（cueVolume）可以改，重跑 install 会保留；
// 曲目和场景由 LumiMaker_Workspace/音频设计/配乐设计.json 决定，不要在这里手改。
const BASE = import.meta.env.BASE_URL;

const TUNING = /*TUNING*/{
  "volumes": {
    "bgm": 0.38,
    "bgs": 0.5,
    "me": 0.55,
    "se": 0.5
  },
  "fade": {
    "bgmOut": 1.2,
    "bgmIn": 1.6,
    "bgs": 2.5
  },
  "duck": {
    "to": 0.3,
    "attack": 0.15,
    "release": 0.8
  },
  "bgsGap": {
    "on": [
      40,
      90
    ],
    "off": [
      15,
      40
    ]
  },
  "seThrottleMs": 70,
  "seMaxVoices": 6,
  "cueVolume": {}
}/*END*/;

export default {
  enabled: true,
  volumes: TUNING.volumes,
  fade: TUNING.fade,
  duck: TUNING.duck,
  bgsGap: TUNING.bgsGap,
  seThrottleMs: TUNING.seThrottleMs,
  seMaxVoices: TUNING.seMaxVoices,
  cues: {
    "bgm-company": {
      ch: "bgm",
      files: [BASE + "audio/bgm/cyb-104_scheming_b.mp3", BASE + "audio/bgm/hor-436_suspense_b.mp3"],
      volume: 1
    },
    "bgm-drone": {
      ch: "bgm",
      files: [BASE + "audio/bgm/cyb-003_tense_b.mp3", BASE + "audio/bgm/doc-227_tense_a.mp3"],
      volume: 1
    },
    "bgm-finale": {
      ch: "bgm",
      files: [BASE + "audio/bgm/bat-003_fierce_b.mp3", BASE + "audio/bgm/bat-101_tense_a.mp3"],
      volume: 1
    },
    "bgm-ending": {
      ch: "bgm",
      files: [BASE + "audio/bgm/mys-030_bitter_a.mp3"],
      volume: 1
    },
    "bgs-server": {
      ch: "bgs",
      files: [BASE + "audio/bgs/se-358.mp3"],
      volume: 0.6
    },
    "me-drone-fail": {
      ch: "me",
      files: [BASE + "audio/me/me-002.mp3"],
      volume: 1
    },
    "me-drone-clear": {
      ch: "me",
      files: [BASE + "audio/me/me-131.mp3"],
      volume: 1
    },
    "me-finale-alarm": {
      ch: "me",
      files: [BASE + "audio/me/me-029.mp3"],
      volume: 1
    },
    "me-finale-rescue": {
      ch: "me",
      files: [BASE + "audio/me/me-130.mp3"],
      volume: 1
    },
    "me-takeover": {
      ch: "me",
      files: [BASE + "audio/me/me-151.mp3"],
      volume: 1
    },
    "me-badend": {
      ch: "me",
      files: [BASE + "audio/me/mys-032_bleak_a.mp3"],
      volume: 1
    }
  },
  scenes: {
    title: {
      bgm: null,
      bgs: null
    },
    phone: {
      bgm: null,
      bgs: null
    },
    cinematic: {
      bgm: null,
      bgs: null
    },
    alley: {
      bgm: null,
      bgs: null
    },
    company: {
      bgm: "bgm-company",
      bgs: null
    },
    drone: {
      bgm: "bgm-drone",
      bgs: "bgs-server"
    },
    finale: {
      bgm: "bgm-finale",
      bgs: null
    },
    takeover: {
      bgm: null,
      bgs: null
    },
    ending: {
      bgm: "bgm-ending",
      bgs: null
    }
  },
};
