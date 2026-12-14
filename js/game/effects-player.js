
/* ==========================================
   NIGHT ROAD｜玩家狀態效果
   檔案：effects-player.js
========================================== */

(() => {
    "use strict";

    const E = window.NIGHTROAD_EFFECTS;

    if (!E) {
        console.error("找不到 NIGHTROAD_EFFECTS 核心模組。");
        return;
    }

    /* ---------- 共用：取得玩家能力狀態 ---------- */

    function getAbility(player) {
        if (!player || typeof player !== "object") {
            return null;
        }

        if (!player.specialAbility) {
            player.specialAbility = {
                used: false
            };
        }

        return player.specialAbility;
    }

    /* ==========================================
       精神值變動

       精神值實際降低至 2 點或以下時，
       通知 play-mental.js 檢查心理干擾。
    ========================================== */

    E.changeSanity = function (playerId, amount) {
        const player = E.getPlayer(playerId);

        if (!player) {
            return E.result(
                false,
                "找不到指定玩家。"
            );
        }

        const value = Number(amount);

        if (!Number.isFinite(value)) {
            return E.result(
                false,
                "精神值變動數值不正確。"
            );
        }

        const maxSanity = Number.isFinite(player.maxSanity)
            ? player.maxSanity
            : 4;

        const before = player.sanity;

        player.sanity = Math.max(
            0,
            Math.min(maxSanity, before + value)
        );

        const after = player.sanity;

        /* ---------- 心理干擾觸發 ---------- */

        // 只有實際損失精神值才檢查
        if (
            after < before &&
            after <= 2
        ) {
            const P = window.NIGHTROAD_PLAY;

            if (
                P &&
                typeof P.triggerMentalInterference === "function"
            ) {
                // 同步最新遊戲狀態
                P.gameData = E.getState();

                P.triggerMentalInterference(
                    playerId,
                    "精神值降低"
                );
            } else {
                console.warn(
                    "心理干擾系統尚未載入，無法觸發心理干擾卡。"
                );
            }
        }

        return E.result(
            true,
            `${player.name} 精神值：${before} → ${after}`,
            {
                player,
                before,
                after,
                change: after - before
            }
        );
    };

    /* ==========================================
       同行者｜互相扶持
       每場遊戲限使用一次
    ========================================== */

    E.useCompanionAbility = function (
        companionId,
        targetPlayerId
    ) {
        const state = E.getState();

        const companion = E.getPlayer(companionId);
        const target = E.getPlayer(targetPlayerId);

        if (!state || !companion || !target) {
            return E.result(
                false,
                "找不到遊戲或玩家資料。"
            );
        }

        // 確認使用者是同行者
        if (companion.role !== "同行者") {
            return E.result(
                false,
                "只有同行者可以使用互相扶持能力。"
            );
        }

        const ability = getAbility(companion);

        if (!ability) {
            return E.result(
                false,
                "無法取得角色能力資料。"
            );
        }

        // 每場遊戲只能使用一次
        if (ability.used) {
            return E.result(
                false,
                "同行者本場遊戲已經使用過角色能力。"
            );
        }

        // 目標只能是自己或同地點隊友
        if (companion.id !== target.id) {
            if (
                !companion.location ||
                !target.location ||
                companion.location !== target.location
            ) {
                return E.result(
                    false,
                    "只能選擇自己或同一地點的隊友。"
                );
            }
        }

        const maxSanity = Number.isFinite(Number(target.maxSanity))
            ? Number(target.maxSanity)
            : 4;

        // 精神值已滿，不消耗能力
        if (target.sanity >= maxSanity) {
            return E.result(
                false,
                `${target.name} 的精神值已經達到上限，無法恢復。`
            );
        }

        // 保存操作前狀態
        if (!E.snapshot()) {
            return E.result(
                false,
                "無法建立操作紀錄，請稍後再試。"
            );
        }

        // 恢復 1 點精神值
        const sanityResult = E.changeSanity(
            target.id,
            1
        );

        if (!sanityResult.success) {
            return sanityResult;
        }

        // 重新取得最新玩家資料
        const updatedCompanion = E.getPlayer(companionId);

        if (!updatedCompanion) {
            return E.result(
                false,
                "無法取得最新的同行者資料。"
            );
        }

        // 標記能力已使用
        const updatedAbility = getAbility(updatedCompanion);

        updatedAbility.used = true;

        // 確保行動紀錄存在
        if (!Array.isArray(updatedCompanion.actions)) {
            updatedCompanion.actions = [];
        }

        // 記錄玩家行動
        updatedCompanion.actions.push({
            round: state.currentRound,
            action: "角色能力",
            ability: "互相扶持",
            targetPlayerId: target.id
        });

        const message =
            `${companion.name} 使用「互相扶持」，` +
            `${target.name} 恢復 1 點精神值。`;

        E.saveState();
        E.addLog(message);

        return E.result(
            true,
            message,
            {
                companion,
                target,
                sanity: target.sanity,
                abilityUsed: true
            }
        );
    };

    console.log("NIGHT ROAD 玩家狀態效果模組載入完成。");

})();
