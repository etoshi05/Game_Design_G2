/* ========================================
   NIGHT ROAD｜GAME DATA
   檔案：game-data.js

   負責：
   1. 整合所有卡牌資料
   2. 建立完整卡牌資料庫
   3. 提供卡牌查詢功能
======================================== */

(() => {
    "use strict";

    const DATA = window.NIGHTROAD_DATA_PARTS;

    if (!DATA) {
        console.error("NIGHTROAD_DATA_PARTS 尚未載入。");
        return;
    }

    const requiredModules = [
        "roles",
        "rules",
        "clues",
        "mental",
        "items",
        "events",
        "conditionalRuleTemplates"
    ];

    const missingModules = requiredModules.filter(
        key => DATA[key] === undefined
    );

    if (missingModules.length > 0) {
        console.error(
            "以下卡牌資料模組尚未載入：",
            missingModules
        );

        return;
    }

    /* ========================================
       六種類型卡牌
    ======================================== */

    const roles = DATA.roles;
    const rules = DATA.rules;
    const conditionalRuleTemplates =
        DATA.conditionalRuleTemplates;

    const clues = DATA.clues;
    const mental = DATA.mental;
    const items = DATA.items;
    const events = DATA.events;

    /* ========================================
       合併卡牌資料
    ======================================== */

    const all = [
        ...roles,
        ...rules,
        ...clues,
        ...mental,
        ...items,
        ...events
    ];

    /* ========================================
       查詢卡牌
    ======================================== */

    function find(id) {
        return all.find(card => card.id === id) || null;
    }

    /* ========================================
       依照類型取得卡牌
    ======================================== */

    function byCategory(category) {
        return all.filter(card =>
            card.category === category
        );
    }

    /* ========================================
       依照 ID 取得指定類型卡牌
    ======================================== */

    function getById(id, category = null) {
        const card = find(id);

        if (!card) {
            return null;
        }

        if (category && card.category !== category) {
            return null;
        }

        return card;
    }

    /* ========================================
       回傳資料
    ======================================== */

    window.NIGHTROAD_GAME_DATA = {
        roles,
        rules,
        conditionalRuleTemplates,
        clues,
        mental,
        items,
        events,

        all,

        find,
        byCategory,
        getById
    };

})();