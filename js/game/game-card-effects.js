
/* ==========================================
   NIGHT ROAD｜卡牌效果系統整合入口
   檔案：game-card-effects.js
========================================== */

(() => {
    "use strict";

    const E = window.NIGHTROAD_EFFECTS;

    if (!E) {
        console.error("找不到 NIGHTROAD_EFFECTS 核心模組。");
        return;
    }

    /* ==========================================
       檢查效果功能是否完整載入
    ========================================== */

    const requiredEffects = [
        "generateRandomRules",
        "initializeRules",
        "verifyRule",
        "evaluateCondition",
        "apply",
        "useItem",
        "resolveEvent03",
        "getEvent06CandidateClues",
        "applyEventSanityLoss",
        "registerEventHandler",
        "beginEventResolution",
        "getEventResolution",
        "dispatchEvent",
        "beginEventPlayerQueue",
        "completeEventPlayer",
        "completeEventTrigger",
        "submitEventChoice",
        "completeEventResolution",
        "resumeEventResolution",
        "changeSanity",
        "useCompanionAbility",
        "collectItem",
        "consumeItem",
        "collectClue",
        "collectEscapeClue",
        "collectExitToken",
        "checkEscapeConditions",
        "resolveGameEnding"
    ];

    const missingEffects = requiredEffects.filter(
        method => typeof E[method] !== "function"
    );

    if (missingEffects.length > 0) {
        console.error(
            "卡牌效果模組載入不完整：",
            missingEffects
        );

        return;
    }

    /* ==========================================
       整合並匯出卡牌效果
    ========================================== */

    window.NIGHTROAD_CARD_EFFECTS = {
        // 規則卡效果
        generateRandomRules: E.generateRandomRules,
        initializeRules: E.initializeRules,
        verifyRule: E.verifyRule,
        evaluateCondition: E.evaluateCondition,

        // 一般卡牌效果
        apply: E.apply,
        useItem: E.useItem,
        resolveEvent03: E.resolveEvent03,
        getEvent06CandidateClues: E.getEvent06CandidateClues,
        applyEventSanityLoss: E.applyEventSanityLoss,
        registerEventHandler: E.registerEventHandler,
        beginEventResolution: E.beginEventResolution,
        getEventResolution: E.getEventResolution,
        dispatchEvent: E.dispatchEvent,
        beginEventPlayerQueue: E.beginEventPlayerQueue,
        completeEventPlayer: E.completeEventPlayer,
        completeEventTrigger: E.completeEventTrigger,
        submitEventChoice: E.submitEventChoice,
        completeEventResolution: E.completeEventResolution,
        resumeEventResolution: E.resumeEventResolution,
        changeSanity: E.changeSanity,

        // 角色能力
        useCompanionAbility: E.useCompanionAbility,

        // 道具效果
        collectItem: E.collectItem,
        consumeItem: E.consumeItem,

        // 線索效果
        collectClue: E.collectClue,
        collectEscapeClue: E.collectEscapeClue,
        collectExitToken: E.collectExitToken,

        // 逃生條件
        checkEscapeConditions: E.checkEscapeConditions,
        resolveGameEnding: E.resolveGameEnding
    };

    console.log("NIGHT ROAD 卡牌效果系統載入完成。");

})();
