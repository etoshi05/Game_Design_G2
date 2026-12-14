/* ========================================
   NIGHT ROAD｜角色卡資料
   檔案：data-roles.js
======================================== */

(() => {
    "use strict";

    window.NIGHTROAD_DATA_PARTS =
        window.NIGHTROAD_DATA_PARTS || {};

    const ASSET = "assets/cards";

    const roleDefinitions = [
        {
            id: "ROLE-01",
            name: "守夜人",
            imageNumber: "01",
            description:
                "角色能力：預知。每場遊戲限使用一次。每回合開始討論事件卡之前，可以偷偷查看一張事件卡，並將其放回原位。"
        },
        {
            id: "ROLE-02",
            name: "記錄者",
            imageNumber: "02",
            description:
                "角色能力：交叉比對。每場遊戲限使用一次。驗證規則時，可以不消耗一張規則證據卡，但仍須持有與該規則對應的規則證據卡才能使用此能力。"
        },
        {
            id: "ROLE-03",
            name: "引路人",
            imageNumber: "03",
            description:
                "角色能力：尋找方向。每場遊戲限使用一次。進行探索時，可以從該地點尚未取得的兩張可用卡牌中選擇一張取得，另一張放回牌堆底。"
        },
        {
            id: "ROLE-04",
            name: "同行者",
            imageNumber: "04",
            description:
                "角色能力：互相扶持。每場遊戲限使用一次。選擇自己或同一地點的一名隊友，恢復 1 點精神值，精神值最高不能超過 4 點。"
        },
        {
            id: "ROLE-05",
            name: "守護者",
            imageNumber: "05",
            description:
                "角色能力：穩定心神。每場遊戲限使用一次。當自己或同一地點的一名隊友即將因事件效果失去精神值時，可以使用此能力，使該次精神值損失減少 1 點，最低為 0 點。"
        },
        {
            id: "ROLE-06",
            name: "探路者",
            imageNumber: "06",
            description:
                "角色能力：深入搜尋。每場遊戲限使用一次。進行探索時，可以額外取得該地點一張尚未被取得的可用卡牌，但必須符合該地點的探索條件。"
        }
    ];

    const roles = roleDefinitions.map(role => ({
        id: role.id,
        category: "角色卡",
        name: role.name,

        image:
            `${ASSET}/roles/sheet01-card${role.imageNumber}.png`,

        description: role.description,

        effect: {
            type: "manual",
            value: null
        },

        confirmed: false
    }));

    window.NIGHTROAD_DATA_PARTS.roles = roles;

})();