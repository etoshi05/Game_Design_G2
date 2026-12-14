/* ========================================
   NIGHT ROAD｜道具卡資料
   檔案：data-items.js
======================================== */

(() => {
    "use strict";

    window.NIGHTROAD_DATA_PARTS =
        window.NIGHTROAD_DATA_PARTS || {};

    const ASSET = "assets/cards";

    const itemDefinitions = [
        {
            id: "ITEM-01",
            name: "手電筒",

            description:
                "當發生「燈光熄滅」事件時，可以使用手電筒，使自己本回合探索不受到精神值減少的影響。",

            useEffect: {
                type: "sanity-protection",
                triggerEvent: "燈光熄滅",
                duration: "current-round",
                consume: true
            }
        },
        {
            id: "ITEM-02",
            name: "舊日記",

            description:
                "持有者在驗證規則時，可以將舊日記作為額外的線索輔助，使用該線索公開討論該規則的相關內容。",

            useEffect: {
                type: "rule-discussion-support",
                consume: true
            }
        },
        {
            id: "ITEM-03",
            name: "安神香包",

            description:
                "使用後恢復自己 1 點精神值，精神值最高不能超過 4 點。",

            useEffect: {
                type: "sanity",
                value: 1,
                consume: true
            }
        },
        {
            id: "ITEM-04",
            name: "銅製鑰匙",

            description:
                "開啟村口大門的必要道具。玩家必須取得銅製鑰匙，才能執行最終逃離行動。",

            useEffect: {
                type: "escape-key",
                consume: false
            }
        },
        {
            id: "ITEM-05",
            name: "紅線",

            description:
                "發生「重複路口」事件時，可以使用紅線，使自己本回合在山徑正常探索，不受該事件限制。",

            useEffect: {
                type: "exploration-protection",
                triggerEvent: "重複路口",
                location: "山徑",
                duration: "current-round",
                consume: true
            }
        },
        {
            id: "ITEM-06",
            name: "舊式懷錶",

            description:
                "使用後，全隊可以額外進行一次規則討論，討論時間增加 1 分鐘。",

            useEffect: {
                type: "extra-rule-discussion",
                extraMinutes: 1,
                consume: true
            }
        }
    ];

    const items = itemDefinitions.map((item, index) => ({
        id: item.id,
        category: "道具卡",
        name: item.name,

        image:
            `${ASSET}/tools/sheet17-card${String(index + 1).padStart(2, "0")}.png`,

        description: item.description,

        // 抽到時先取得道具，不會直接執行使用效果
        effect: {
            type: "item",
            itemId: item.id
        },

        // 真正使用道具時才執行
        useEffect: item.useEffect,

        confirmed: true
    }));

    window.NIGHTROAD_DATA_PARTS.items = items;

})();