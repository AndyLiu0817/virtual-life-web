// 暫定，待 Andy 確認。
export const careerTuning = {
  promoteScore: 2, // 暫定：一般職業升一級所需績效分
  majorPromoteScore: 1, // 暫定：科系相符時降低門檻
  decentSalary: true, // 暫定：本圈領過薪算 1 分
  decentBattleWins: 1, // 暫定：本圈勝場門檻
  decentProperties: 1, // 暫定：持有街區門檻
  decentCashHold: true, // 暫定：現金未低於本圈起點算 1 分
  demoteMinLosses: 2, // 暫定：明顯失手才可能降職
  demoteCashRatio: 0.5, // 暫定：現金掉到本圈起點一半以下
  hospitalTurns: 2, // 暫定：戰敗住院回合
  doctorHospitalTurns: 1, // 暫定：醫師住院回合減半
  trapHalf: 0.5, // 暫定：消防員／靈甲戰士陷阱減半
  jobEventChance: 0.1, // 暫定：事件格觸發職業專屬事件
  fortuneChance: 0.05, // 暫定：事件格觸發命運抽籤
  fortuneBaseGood: 0.45, // 暫定：命運抽籤基礎好運
  fortuneZodiacBonus: 0.12, // 暫定：星座主屬達標加好運
  fortuneBloodBonus: 0.08, // 暫定：血型主屬達標加好運
  fortuneStatFloor: 200, // 暫定：四維達標門檻
  fortuneGoodCash: [18000, 36000] as const,
  fortuneBadCash: [8000, 16000] as const,
  fortuneGoodStat: [35, 70] as const,
  fortuneBadStat: [20, 40] as const,
  timeWalkerSteps: 1, // 暫定：時空行者額外步數
  beastMasterCapture: 0.1, // 暫定：馭獸師收服加成
  spiritGuardStation: 1.2, // 暫定：靈域守駐守加成
  spiritMedicHeal: 0.1, // 暫定：靈醫每回合回復比例
  weaverDamage: 0.15, // 暫定：織影者對靈能對手傷害
} as const;

export const careerLapDefaults = () => ({
  salary: 0,
  battleWins: 0,
  battleLosses: 0,
  cashAtLap: 0,
});
