/* ==========================================
   NIGHT ROAD｜規則卡判定
   檔案：effects-rules.js
========================================== */

(() => {
    "use strict";

    const E = window.NIGHTROAD_EFFECTS;

    if (!E) {
        console.error("找不到 NIGHTROAD_EFFECTS 核心模組。");
        return;
    }

    /* ==========================================
       隨機分配隱藏規則
       每局 3 真、4 假、3 條件規則
    ========================================== */

    E.generateRandomRules = function (
        ruleCards = E.DATA.rules
    ) {
        if (!Array.isArray(ruleCards) || ruleCards.length !== 10) {
            return E.result(
                false,
                "規則卡資料必須剛好有 10 張。"
            );
        }

        const conditionalTemplates = E.DATA.conditionalRuleTemplates;

        if (
            !Array.isArray(conditionalTemplates) ||
            conditionalTemplates.length !== 3
        ) {
            return E.result(
                false,
                "條件規則資料必須有 3 種。"
            );
        }

        const counts = window.NIGHTROAD_PLAY?.RULE_COUNTS;
        const countKeys = ["true", "false", "conditional"];

        if (
            !counts ||
            countKeys.some(key =>
                !Number.isInteger(counts[key]) || counts[key] < 0
            ) ||
            countKeys.reduce((total, key) => total + counts[key], 0) !== ruleCards.length
        ) {
            return E.result(
                false,
                "規則數量設定無效，必須是非負整數且總數須等於規則卡數量。"
            );
        }

        const types = E.shuffle(
            countKeys.flatMap(type =>
                Array(counts[type]).fill(type)
            )
        );

        const cards = E.shuffle(ruleCards);
        const conditions = E.shuffle(conditionalTemplates);

        let conditionIndex = 0;

        const rules = cards.map((card, index) => {
            const type = types[index];

            let condition = null;

            if (type === "conditional") {
                condition = conditions[conditionIndex];
                conditionIndex++;
            }

            return {
                id: card.id,
                name: card.name,
                type,
                condition,
                verified: false,
                result: null
            };
        });

        return E.result(
            true,
            "本局隱藏規則已隨機分配。",
            { rules }
        );
    };

    /* ==========================================
       初始化本局規則
    ========================================== */

    E.initializeRules = function () {
        if (!E.checkModules()) {
            return E.result(
                false,
                "遊戲模組尚未正確載入。"
            );
        }

        const state = E.getState();

        if (!state) {
            return E.result(
                false,
                "目前沒有進行中的遊戲。"
            );
        }

        const generated = E.generateRandomRules(E.DATA.rules);

        if (!generated.success) {
            return generated;
        }

        // 保存操作前狀態
        if (!E.snapshot()) {
            return E.result(
                false,
                "無法建立操作紀錄，規則初始化失敗。"
            );
        }

        state.hiddenRules = generated.rules;
        state.verifiedRules = [];

        if (!E.commit("本局 10 張隱藏規則已重新隨機分配。")) {
            return E.result(
                false,
                "隱藏規則儲存失敗，已回復操作前狀態。"
            );
        }

        return E.result(
            true,
            "隱藏規則初始化完成。",
            { rules: generated.rules }
        );
    };

    /* ==========================================
       條件規則判定
    ========================================== */

    E.evaluateCondition = function (condition, context = {}) {
        if (!condition || typeof condition !== "object") {
            return null;
        }

        const state = E.getState();

        if (!state) {
            return null;
        }

        const player = E.getPlayer(context.playerId);

        if (!player) {
            return null;
        }

        switch (condition.type) {
            case "player-sanity-lte":
                return Number(player.sanity) <= Number(condition.value);

            case "player-has-clue":
                return Array.isArray(player.clues) &&
                    player.clues.includes(condition.clueId);

            case "all-escape-conditions-met": {
                const hasEnoughRules =
                    Array.isArray(state.verifiedRules) &&
                    state.verifiedRules.length >= 2;

                const hasEscapeClues =
                    Array.isArray(state.escapeClues) &&
                    state.escapeClues.includes("CLUE-06") &&
                    state.escapeClues.includes("CLUE-07");

                const hasExitToken = state.exitToken === true;

                return (
                    hasEnoughRules &&
                    hasEscapeClues &&
                    hasExitToken
                );
            }

            default:
                break;
        }

        // 保留原本一般條件運算方式
        const actual = context[condition.field];
        const expected = condition.value;

        if (actual === undefined || expected === undefined) {
            return null;
        }

        switch (condition.operator) {
            case "equals":
                return actual === expected;

            case "notEquals":
                return actual !== expected;

            case "gte":
                return Number(actual) >= Number(expected);

            case "lte":
                return Number(actual) <= Number(expected);

            case "gt":
                return Number(actual) > Number(expected);

            case "lt":
                return Number(actual) < Number(expected);

            case "includes":
                return Array.isArray(actual) &&
                    actual.includes(expected);

            default:
                return null;
        }
    };

    /* ==========================================
       找出玩家持有且對應該規則的證據卡
    ========================================== */

    function findRuleEvidence(player, ruleId) {
        if (!player || !Array.isArray(player.clues)) {
            return null;
        }

        const clues = E.DATA.clues || [];

        return clues.find(clue =>
            player.clues.includes(clue.id) &&
            clue.clueType === "rule-evidence" &&
            Array.isArray(clue.relatedRules) &&
            clue.relatedRules.includes(ruleId)
        ) || null;
    }

    /* ==========================================
       驗證規則
    ========================================== */

    E.verifyRule = function (ruleId, context = {}) {
        const state = E.getState();

        if (!state) {
            return E.result(
                false,
                "目前沒有進行中的遊戲。"
            );
        }

        if (!Array.isArray(state.hiddenRules)) {
            return E.result(
                false,
                "找不到本局隱藏規則資料。"
            );
        }

        const rule = state.hiddenRules.find(
            item => item.id === ruleId
        );

        if (!rule) {
            return E.result(
                false,
                "找不到這張規則卡。"
            );
        }

        if (rule.verified) {
            return E.result(
                false,
                "這張規則卡已經驗證過。"
            );
        }

        // 必須指定執行驗證的玩家
        const player = E.getPlayer(context.playerId);

        if (!player) {
            return E.result(
                false,
                "找不到執行驗證的玩家。"
            );
        }

        // 必須持有對應規則的證據卡
        const evidence = findRuleEvidence(player, ruleId);

        if (!evidence) {
            return E.result(
                false,
                "玩家沒有持有與這張規則卡對應的規則證據卡。"
            );
        }

        // 記錄者能力判斷：由主持人自行決定是否使用
        const isRecorder = player.role === "記錄者";
        const abilityUsed = player.specialAbility?.used === true;

        const useRecorderAbility =
            isRecorder &&
            !abilityUsed &&
            context.useRecorderAbility === true;

        // 防止非記錄者或已使用能力的玩家強制使用
        if (
            context.useRecorderAbility === true &&
            !useRecorderAbility
        ) {
            return E.result(
                false,
                "目前無法使用記錄者的交叉比對能力。"
            );
        }

        // 判定規則結果
        let valid = false;

        if (rule.type === "true") {
            valid = true;
        } else if (rule.type === "false") {
            valid = false;
        } else if (rule.type === "conditional") {
            const conditionResult = E.evaluateCondition(
                rule.condition,
                context
            );

            if (conditionResult === null) {
                return E.result(
                    false,
                    "條件式規則尚缺少實際條件或判定資料，暫時無法驗證。",
                    {
                        pending: true,
                        rule
                    }
                );
            }

            valid = conditionResult && rule.condition.result === true;
        } else {
            return E.result(
                false,
                "規則類型不正確。"
            );
        }

        // 開始正式驗證，先建立快照
        if (!E.snapshot()) {
            return E.result(
                false,
                "無法建立操作紀錄，規則驗證失敗。"
            );
        }

        rule.verified = true;
        rule.result = valid ? "valid" : "invalid";

        if (!Array.isArray(state.verifiedRules)) {
            state.verifiedRules = [];
        }

        if (
            valid &&
            !state.verifiedRules.includes(rule.id)
        ) {
            state.verifiedRules.push(rule.id);
        }

        // 記錄者：保留證據卡，並消耗一次能力
        if (useRecorderAbility) {
            if (!player.specialAbility) {
                player.specialAbility = {
                    used: false
                };
            }

            player.specialAbility.used = true;

            if (!Array.isArray(player.actions)) {
                player.actions = [];
            }

            player.actions.push({
                round: state.currentRound,
                action: "角色能力",
                ability: "交叉比對",
                ruleId: rule.id
            });
        } else {
            // 一般玩家：消耗對應證據卡
            const evidenceIndex = player.clues.indexOf(evidence.id);

            if (evidenceIndex !== -1) {
                player.clues.splice(evidenceIndex, 1);
            }
        }

        const message = valid
            ? `規則「${rule.name}」驗證成功！`
            : `規則「${rule.name}」驗證失敗。`;

        const abilityMessage = useRecorderAbility
            ? "記錄者使用交叉比對，保留了規則證據卡。"
            : `已消耗規則證據卡：${evidence.name}`;

        if (
            context.skipSave !== true &&
            !E.commit(`${message}${abilityMessage}`)
        ) {
            return E.result(
                false,
                "規則驗證儲存失敗，已回復操作前狀態。"
            );
        }

        return E.result(
            true,
            message,
            {
                valid,
                ruleId,
                rule,
                evidenceId: evidence.id,
                recorderAbilityUsed: useRecorderAbility,
                evidenceConsumed: !useRecorderAbility
            }
        );
    };

    console.log("NIGHT ROAD 規則卡判定模組載入完成。");

})();
