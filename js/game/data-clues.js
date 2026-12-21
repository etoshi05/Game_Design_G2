/* ========================================
   NIGHT ROAD｜線索卡資料
   檔案：data-clues.js
======================================== */

(() => {
    "use strict";

    window.NIGHTROAD_DATA_PARTS =
        window.NIGHTROAD_DATA_PARTS || {};

    const ASSET = "assets/cards";

    // EVENT-09 正式分類對照：逃生卡為逃命必要線索；特殊線索為一般線索；
    // 傳說線索為條件線索；規則證據不屬於 EVENT-09 的候選線索。
    const EVENT09_TYPE_MAP = {
        escape: "escape-required",
        legend: "conditional",
        special: "general",
        "rule-evidence": "excluded"
    };

    const clueDefinitions = [
        {
            id: "CLUE-01",
            name: "被撕去的日記",
            sheet: "11",
            imageNumber: "01",
            type: "rule-evidence",
            relatedRules: ["RULE-01", "RULE-02"]
        },
        {
            id: "CLUE-02",
            name: "山徑巡查紀錄",
            sheet: "11",
            imageNumber: "02",
            type: "rule-evidence",
            relatedRules: ["RULE-04", "RULE-05"]
        },
        {
            id: "CLUE-03",
            name: "走廊燈光紀錄",
            sheet: "11",
            imageNumber: "03",
            type: "rule-evidence",
            relatedRules: ["RULE-03", "RULE-06"]
        },
        {
            id: "CLUE-04",
            name: "遺失物品清單",
            sheet: "11",
            imageNumber: "04",
            type: "rule-evidence",
            relatedRules: ["RULE-07", "RULE-08"]
        },
        {
            id: "CLUE-05",
            name: "老屋訪客紀錄",
            sheet: "11",
            imageNumber: "05",
            type: "rule-evidence",
            relatedRules: ["RULE-09", "RULE-10"]
        },
        {
            id: "CLUE-11",
            name: "被遺忘的名字",
            sheet: "11",
            imageNumber: "06",
            type: "legend"
        },
        {
            id: "CLUE-06",
            name: "山徑地圖",
            sheet: "13",
            imageNumber: "01",
            type: "escape"
        },
        {
            id: "CLUE-07",
            name: "村口紀錄",
            sheet: "13",
            imageNumber: "02",
            type: "escape"
        },
        {
            id: "CLUE-08",
            name: "破碎的路標",
            sheet: "13",
            imageNumber: "03",
            type: "special"
        },
        {
            id: "CLUE-09",
            name: "遺留的車票",
            sheet: "13",
            imageNumber: "04",
            type: "special"
        },
        {
            id: "CLUE-10",
            name: "出口旁的記號",
            sheet: "13",
            imageNumber: "05",
            type: "special"
        },
        {
            id: "CLUE-12",
            name: "最後一頁",
            sheet: "13",
            imageNumber: "06",
            type: "legend"
        }
    ];

    const clues = clueDefinitions.map(card => {
        let effectType = "clue";

        if (card.type === "escape") {
            effectType = "escape-clue";
        }

        return {
            id: card.id,
            category: "線索卡",
            name: card.name,

            image:
                `${ASSET}/clues/sheet${card.sheet}-card${card.imageNumber}.png`,

            description: "依照實體線索卡內容判定。",

            clueType: card.type,

            event09Type: EVENT09_TYPE_MAP[card.type] || "excluded",

            relatedRules: card.relatedRules || [],

            effect: {
                type: effectType,
                clueId: card.id
            },

            confirmed: true
        };
    });

    window.NIGHTROAD_DATA_PARTS.clues = clues;

})();
