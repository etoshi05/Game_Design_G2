/* ========================================
   NIGHT ROAD｜規則卡資料
   檔案：data-rules.js
======================================== */

(() => {
    "use strict";

    window.NIGHTROAD_DATA_PARTS =
        window.NIGHTROAD_DATA_PARTS || {};

    const ASSET = "assets/cards";

    const ruleNames = {
        "RULE-01": "不要回應呼喚",
        "RULE-02": "三次敲門",
        "RULE-03": "熄燈後的走廊",
        "RULE-04": "不要獨自前行",
        "RULE-05": "村口的紅色標記",
        "RULE-06": "午夜鐘聲",
        "RULE-07": "不要撿拾地上的物品",
        "RULE-08": "鏡中的自己",
        "RULE-09": "老屋的燈",
        "RULE-10": "不要相信陌生人的指引"
    };

    const sheets = [
        {
            sheet: "03",
            count: 4
        },
        {
            sheet: "05",
            count: 6
        }
    ];

    const rules = [];

    let number = 1;

    sheets.forEach(sheet => {
        for (let i = 1; i <= sheet.count; i++) {
            const cardNumber = String(i).padStart(2, "0");
            const id = `RULE-${String(number).padStart(2, "0")}`;

            rules.push({
                id,
                category: "規則卡",
                name: ruleNames[id] || `規則卡 ${cardNumber}`,

                image:
                    `${ASSET}/rules/sheet${sheet.sheet}-card${cardNumber}.png`,

                description: "卡牌內容待依實體卡牌原文確認。",

                effect: {
                    type: "manual",
                    value: null
                },

                confirmed: false
            });

            number++;
        }
    });

    /* ========================================
       條件規則資料：3 種
    ======================================== */

    const conditionalRuleTemplates = [
        {
            id: "CONDITION-01",
            description: "精神值小於或等於 3 點時生效。",
            type: "player-sanity-lte",
            value: 3,
            result: true
        },
        {
            id: "CONDITION-02",
            description: "取得被遺忘的車票時生效。",
            type: "player-has-clue",
            clueId: "CLUE-09",
            result: true
        },
        {
            id: "CONDITION-03",
            description: "已經達成三項逃脫條件時生效。",
            type: "all-escape-conditions-met",
            result: false
        }
    ];

    window.NIGHTROAD_DATA_PARTS.rules = rules;

    window.NIGHTROAD_DATA_PARTS.conditionalRuleTemplates =
        conditionalRuleTemplates;

})();