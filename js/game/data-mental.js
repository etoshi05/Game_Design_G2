/* ========================================
   NIGHT ROAD｜心理干擾卡資料
   檔案：data-mental.js
======================================== */

(() => {
    "use strict";

    window.NIGHTROAD_DATA_PARTS =
        window.NIGHTROAD_DATA_PARTS || {};

    const ASSET = "assets/cards";

    const mentalDefinitions = [
        {
            id: "MIND-01",
            name: "耳邊低語",
            description:
                "本回合你不能主動公開自己持有的線索卡內容，但可以回答隊友提出的問題，也可以正常參與討論。",
            effect: {
                type: "restrict-clue-reveal",
                duration: "current-round"
            }
        },
        {
            id: "MIND-02",
            name: "記憶錯置",
            description:
                "本回合你不能使用尚未驗證的規則作為行動依據，也不能將未驗證的規則告訴隊友或宣稱它是真的。",
            effect: {
                type: "restrict-unverified-rule",
                duration: "current-round"
            }
        },
        {
            id: "MIND-03",
            name: "無法辨認的身影",
            description:
                "本回合若要進行探索，必須選擇至少有一名隊友所在的地點。若沒有隊友同行，則不能執行探索行動。",
            effect: {
                type: "require-teammate-location",
                duration: "current-round"
            }
        },
        {
            id: "MIND-04",
            name: "時間停滯",
            description:
                "本回合不能進行探索或逃離行動，只能選擇移動、休息或驗證規則。",
            effect: {
                type: "restrict-actions",
                blockedActions: ["explore", "escape"],
                allowedActions: ["move", "rest", "verify"],
                duration: "current-round"
            }
        },
        {
            id: "MIND-05",
            name: "錯誤的聲音",
            description:
                "本回合不能將事件卡提供的額外提示視為正式逃生線索，也不能依照該提示直接取得逃生線索。已經取得的線索卡不受影響。",
            effect: {
                type: "restrict-event-hints",
                duration: "current-round"
            }
        },
        {
            id: "MIND-06",
            name: "最後的清醒",
            description:
                "選擇一張自己持有的線索卡，立即公開給所有玩家。完成後，自己的精神值減少 1 點。",
            effect: {
                type: "reveal-clue-and-lose-sanity",
                sanityLoss: 1,
                duration: "immediate"
            }
        }
    ];

    const mental = mentalDefinitions.map((card, index) => ({
        id: card.id,
        category: "心理干擾卡",
        name: card.name,

        image:
            `${ASSET}/mental/sheet15-card${String(index + 1).padStart(2, "0")}.png`,

        description: card.description,

        effect: card.effect,

        confirmed: true
    }));

    window.NIGHTROAD_DATA_PARTS.mental = mental;

})();