/* ==========================================
   NIGHT ROAD｜玩家道具背包
   檔案：play-inventory.js
========================================== */

(() => {
    "use strict";

    const P = window.NIGHTROAD_PLAY;

    if (!P) {
        console.error("NIGHTROAD_PLAY 尚未載入。");
        return;
    }


    /* ---------- 目前選擇資料 ---------- */

    P.selectedInventoryItem = null;
    P.selectedRuleId = null;
    P.currentExplorationLocation = null;


    /* ---------- 顯示玩家背包 ---------- */

    P.renderInventory = function () {
        const el = P.el;

        if (
            !P.gameData ||
            !el ||
            !el.inventoryGrid ||
            !el.inventoryDetail ||
            !el.useItemButton
        ) {
            return;
        }

        const player = P.getActivePlayer();

        el.inventoryGrid.innerHTML = "";
        el.inventoryDetail.hidden = true;
        el.useItemButton.disabled = true;

        P.selectedInventoryItem = null;
        P.selectedRuleId = null;

        if (!player) {
            el.inventoryGrid.appendChild(
                P.makeElement(
                    "p",
                    "inventory-empty",
                    "請先選擇玩家。"
                )
            );

            return;
        }

        if (
            !Array.isArray(player.items) ||
            player.items.length === 0
        ) {
            el.inventoryGrid.appendChild(
                P.makeElement(
                    "p",
                    "inventory-empty",
                    `${player.name} 目前沒有持有道具。`
                )
            );

            return;
        }

        player.items.forEach(itemId => {
            const item = P.DATA.find(itemId);

            if (!item) return;

            const button = P.makeElement(
                "button",
                "inventory-card"
            );

            button.type = "button";

            button.append(
                P.makeElement("strong", "", item.name),
                P.makeElement("small", "", item.id)
            );

            button.addEventListener("click", () => {
                P.selectInventoryItem(item, button);
            });

            el.inventoryGrid.appendChild(button);
        });
    };


    /* ---------- 選擇道具 ---------- */

    P.selectInventoryItem = function (item, button) {
        if (
            !item ||
            !button ||
            !P.el ||
            !P.el.inventoryGrid ||
            !P.el.inventoryDetail ||
            !P.el.inventoryItemName ||
            !P.el.inventoryItemDescription ||
            !P.el.inventoryUseOptions ||
            !P.el.useItemButton
        ) {
            return;
        }

        P.selectedInventoryItem = item;
        P.selectedRuleId = null;

        P.el.inventoryGrid
            .querySelectorAll(".inventory-card")
            .forEach(card => {
                card.classList.remove("active");
            });

        button.classList.add("active");

        P.el.inventoryDetail.hidden = false;
        P.el.inventoryItemName.textContent = item.name;
        P.el.inventoryItemDescription.textContent = item.description;

        P.el.inventoryUseOptions.innerHTML = "";

        const effect = item.useEffect;

        if (!effect) {
            P.el.inventoryUseOptions.textContent =
                "此道具尚未設定使用效果。";

            P.el.useItemButton.disabled = true;
            return;
        }


        /* ---------- 舊日記：選擇規則卡 ---------- */

        if (effect.type === "rule-discussion-support") {
            const label = P.makeElement(
                "label",
                "",
                "選擇要討論的規則卡"
            );

            const select = P.makeElement("select");
            select.className = "setup-field-select";

            const placeholder = P.makeElement(
                "option",
                "",
                "請選擇規則卡"
            );

            placeholder.value = "";
            select.appendChild(placeholder);

            if (!Array.isArray(P.DATA.rules)) {
                console.error("找不到規則卡資料：P.DATA.rules");

                P.el.inventoryUseOptions.textContent =
                    "目前無法載入規則卡清單。";

                P.el.useItemButton.disabled = true;
                return;
            }

            P.DATA.rules.forEach(card => {
                const option = P.makeElement(
                    "option",
                    "",
                    `${card.id}｜${card.name}`
                );

                option.value = card.id;
                select.appendChild(option);
            });

            select.addEventListener("change", () => {
                P.selectedRuleId = select.value || null;
            });

            P.el.inventoryUseOptions.append(
                label,
                select
            );
        }


        /* ---------- 顯示道具消耗資訊 ---------- */

        const consumeText = P.makeElement(
            "p",
            "",
            effect.consume === false
                ? "此道具使用後不會消耗。"
                : "此道具使用後會消耗。"
        );

        P.el.inventoryUseOptions.appendChild(consumeText);

        P.el.useItemButton.disabled = false;
    };


    /* ---------- 使用道具 ---------- */

    P.handleUseItem = function () {
        if (!P.gameData || !P.selectedInventoryItem) {
            return;
        }

        if (P.rejectEndedGameAction()) return;

        if (
            !P.el ||
            !P.el.actionResult ||
            !P.EFFECTS ||
            typeof P.EFFECTS.useItem !== "function" ||
            !P.STATE ||
            typeof P.STATE.get !== "function"
        ) {
            console.error("道具系統或必要介面尚未完整載入。");
            return;
        }

        const player = P.getActivePlayer();

        if (!player) {
            P.el.actionResult.textContent = "請先選擇玩家。";
            return;
        }

        if (player.escaped) {
            P.showInlineMessage("已逃離的玩家不能再使用道具。");
            return;
        }

        const item = P.selectedInventoryItem;
        const effect = item.useEffect;

        if (!effect || !effect.type) {
            P.el.actionResult.textContent =
                "此道具尚未設定使用效果。";

            return;
        }

        if (
            !Array.isArray(player.items) ||
            !player.items.includes(item.id)
        ) {
            P.el.actionResult.textContent =
                "玩家目前沒有持有這個道具。";

            return;
        }


        /* ---------- 舊式懷錶：先確認計時器 ---------- */

        if (
            effect.type === "extra-rule-discussion" &&
            typeof P.startExtraDiscussion !== "function"
        ) {
            P.el.actionResult.textContent =
                "找不到額外討論計時功能，無法使用舊式懷錶。";

            return;
        }


        /* ---------- 建立使用條件 ---------- */

        const context = {};


        /* ---------- 舊日記：取得選擇的規則卡 ---------- */

        if (effect.type === "rule-discussion-support") {
            if (!P.selectedRuleId) {
                P.el.actionResult.textContent =
                    "請先選擇要討論的規則卡。";

                return;
            }

            context.action = "verify";
            context.ruleId = P.selectedRuleId;
        }


        /* ---------- 自動取得目前事件名稱 ---------- */

        if (effect.triggerEvent) {
            const currentEvent = P.gameData.currentEvent;

            const eventCard =
                typeof currentEvent === "string"
                    ? P.DATA.find(currentEvent)
                    : currentEvent;

            context.eventName = eventCard?.name || "";

            if (!context.eventName) {
                P.el.actionResult.textContent =
                    "目前沒有正在發生的事件，無法使用此道具。";

                return;
            }
        }


        /* ---------- 紅線：確認探索地點 ---------- */

        if (effect.location) {
            context.location =
                P.currentExplorationLocation || "";

            if (context.location !== effect.location) {
                P.el.actionResult.textContent =
                    `此道具只能在${effect.location}探索時使用。`;

                return;
            }
        }


        /* ---------- 執行道具效果 ---------- */

        const result = P.EFFECTS.useItem(
            player.id,
            item.id,
            context
        );

        if (!result || !result.success) {
            P.el.actionResult.textContent =
                result?.message || "道具使用失敗。";

            return;
        }


        /* ---------- 更新遊戲資料 ---------- */

        P.gameData = P.STATE.get();

        P.el.actionResult.textContent = result.message;

        P.selectedInventoryItem = null;
        P.selectedRuleId = null;

        P.renderAll();


        /* ---------- 更新主持人提示 ---------- */

        if (P.el.hostHintText) {
            P.el.hostHintText.textContent = result.message;
            P.el.hostHintText.style.color = "#c9a66b";
        }


        /* ---------- 舊式懷錶：額外規則討論 ---------- */

        if (effect.type === "extra-rule-discussion") {
            const extraMinutes =
                Number(effect.extraMinutes) || 1;

            // 原本討論時間為 2 分鐘，額外增加道具設定時間
            const discussionMinutes = 2 + extraMinutes;

            P.startExtraDiscussion(discussionMinutes);
        }
    };


    /* ---------- 綁定背包事件 ---------- */

    P.initInventory = function () {
        if (
            !P.el ||
            !P.el.useItemButton ||
            !P.el.activePlayer
        ) {
            console.error("玩家背包缺少必要的操作元素。");
            return;
        }

        P.el.useItemButton.addEventListener(
            "click",
            P.handleUseItem
        );

        P.el.activePlayer.addEventListener("change", () => {
            P.selectedInventoryItem = null;
            P.selectedRuleId = null;

            P.renderInventory();

            if (P.gameData?.currentPhase === "action") {
                P.renderPhase();
            }
        });
    };

})();
