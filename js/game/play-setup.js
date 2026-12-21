
/* ==========================================
   NIGHT ROAD｜玩家設定與遊戲建立
   檔案：play-setup.js
========================================== */

(() => {
    "use strict";

    const P = window.NIGHTROAD_PLAY;

    if (!P) {
        console.error("找不到 NIGHTROAD_PLAY 主程式。");
        return;
    }


    /* ==========================================
       HTML 元素
    ========================================== */

    P.initElements = function () {
        const $ = P.$;

        P.el = {
            playerCount: $("playerCount"),
            playerSetupGrid: $("playerSetupGrid"),
            startGame: $("startGame"),
            resetGame: $("resetGame"),

            mainStatus: $("mainStatus"),
            roundNumber: $("roundNumber"),

            setupPanel: $("setupPanel"),
            rulesPanel: $("rulesPanel"),
            playersPanel: $("playersPanel"),
            roundPanel: $("roundPanel"),
            logPanel: $("logPanel"),
            bottomControls: $("bottomControls"),
            endingPanel: $("endingPanel"),
            endingTitle: $("endingTitle"),
            endingDescription: $("endingDescription"),

            ruleSummary: $("ruleSummary"),
            ruleList: $("ruleList"),
            playerGrid: $("playerGrid"),

            currentRoundBadge: $("currentRoundBadge"),
            phaseList: $("phaseList"),

            eventTitle: $("eventTitle"),
            eventDescription: $("eventDescription"),
            hostHint: $("hostHint"),
            hostHintText: $("hostHintText"),

            actionArea: $("actionArea"),
            activePlayer: $("activePlayer"),
            actionResult: $("actionResult"),

            inventoryGrid: $("inventoryGrid"),
            inventoryDetail: $("inventoryDetail"),
            inventoryItemName: $("inventoryItemName"),
            inventoryItemDescription: $("inventoryItemDescription"),
            inventoryUseOptions: $("inventoryUseOptions"),
            useItemButton: $("useItemButton"),

            previousPhase: $("previousPhase"),
            nextPhase: $("nextPhase"),
            previousRound: $("previousRound"),
            undoLastAction: $("undoLastAction"),

            gameLog: $("gameLog")
        };

        const missing = Object.entries(P.el)
            .filter(([, node]) => !node)
            .map(([name]) => name);

        if (missing.length > 0) {
            console.error(
                "play.html 缺少必要元素：",
                missing
            );

            alert(
                "遊戲程式載入失敗，請檢查 play.html 的 HTML 元素。"
            );

            return false;
        }

        return true;
    };


    /* ==========================================
       玩家角色設定
    ========================================== */

    P.renderPlayerSetup = function () {
        const el = P.el;
        const count = Number(el.playerCount.value);

        el.playerSetupGrid.innerHTML = "";

        for (let i = 0; i < count; i++) {
            const card = P.makeElement(
                "div",
                "player-setup-card"
            );

            const title = P.makeElement(
                "strong",
                "",
                `玩家 ${i + 1}`
            );

            const label = P.makeElement(
                "small",
                "",
                "依照現場玩家選擇登記角色"
            );

            const select = P.makeElement(
                "select",
                "player-role-select"
            );

            select.dataset.player = String(i);
            select.required = true;

            // 空白提示選項
            const placeholder = P.makeElement(
                "option",
                "",
                "請選擇角色"
            );

            placeholder.value = "";
            placeholder.disabled = true;
            placeholder.selected = true;

            select.appendChild(placeholder);

            // 加入六張角色卡
            P.ROLES.forEach(role => {
                const option = P.makeElement(
                    "option",
                    "",
                    role
                );

                option.value = role;
                select.appendChild(option);
            });

            // 不預設角色，由主持人手動登記
            select.value = "";

            card.append(title, label, select);
            el.playerSetupGrid.appendChild(card);
        }
    };

    /* ==========================================
       收集玩家角色
    ========================================== */

    P.collectRoles = function () {
        const selects = [
            ...P.el.playerSetupGrid.querySelectorAll(
                ".player-role-select"
            )
        ];

        // 檢查遊戲人數
        if (![5, 6].includes(selects.length)) {
            P.showInlineMessage(
                "遊戲人數必須為 5～6 人！"
            );

            return null;
        }

        const roles = [];

        // 檢查每位玩家是否選擇角色
        for (let i = 0; i < selects.length; i++) {
            const role = selects[i].value;

            if (!role) {
                P.showInlineMessage(
                    `請先選擇玩家 ${i + 1} 的角色。`
                );

                return null;
            }

            // 確認選擇的角色存在於角色清單
            if (!P.ROLES.includes(role)) {
                P.showInlineMessage(
                    `玩家 ${i + 1} 選擇的角色不存在，請重新選擇。`
                );

                return null;
            }

            roles.push(role);
        }

        // 檢查角色是否重複
        if (new Set(roles).size !== roles.length) {
            P.showInlineMessage(
                "角色不可重複，請重新分配！"
            );

            return null;
        }

        return roles;
    };


    /* ==========================================
       顯示遊戲畫面
    ========================================== */

    P.showGamePanels = function () {
        const el = P.el;

        P.setVisible(el.setupPanel, false);
        P.setVisible(el.rulesPanel, true);
        P.setVisible(el.playersPanel, true);
        P.setVisible(el.roundPanel, true);
        P.setVisible(el.logPanel, true);
        P.setVisible(el.bottomControls, true);
    };


    /* ==========================================
       建立遊戲
    ========================================== */

    P.startGame = function () {
        if (P.gameData) {
            return;
        }

        if (
            !P.STATE ||
            typeof P.STATE.createGame !== "function" ||
            typeof P.STATE.clear !== "function" ||
            !P.EFFECTS ||
            typeof P.EFFECTS.initializeRules !== "function" ||
            typeof P.initMentalData !== "function"
        ) {
            P.showInlineMessage(
                "遊戲模組尚未正確載入，請重新整理頁面。"
            );

            return;
        }

        const roles = P.collectRoles();

        if (!roles) {
            return;
        }

        try {
            const created = P.STATE.createGame(roles);

            if (created === false) {
                P.showInlineMessage(
                    "遊戲建立失敗，請重新嘗試。"
                );

                return;
            }
        } catch (error) {
            console.error("遊戲建立失敗：", error);

            P.showInlineMessage(
                `遊戲建立失敗：${error.message}`
            );

            return;
        }

        P.gameData = P.STATE.get();

        if (!P.gameData) {
            P.STATE.clear();
            P.gameData = null;

            P.showInlineMessage(
                "無法取得遊戲資料，請重新嘗試。"
            );

            return;
        }

        // 初始化本局隱藏規則
        const ruleResult = P.EFFECTS.initializeRules();

        if (!ruleResult.success) {
            P.STATE.clear();
            P.gameData = null;

            P.showInlineMessage(
                `遊戲初始化失敗：${ruleResult.message}\n請重新嘗試開始遊戲。`
            );

            return;
        }

        P.gameData = P.STATE.get();

        /* ---------- 初始化本局卡牌紀錄 ---------- */

        P.gameData.usedEvents = [];
        P.gameData.usedClues = [];
        P.gameData.usedItems = [];
        P.gameData.usedMentalCards = [];

        P.gameData.verifiedRules = [];
        P.gameData.escapeClues = [];
        P.gameData.legendClues = [];

        P.gameData.publicClues = [];

        P.gameData.pendingMentalPlayerId = null;
        P.gameData.pendingMentalReason = null;
        P.gameData.pendingMentalCards = [];

        /* ---------- 初始化回合資料 ---------- */

        P.gameData.currentRound = 1;
        P.gameData.currentPhase = "event";
        P.gameData.currentPlayerIndex = 0;

        P.gameData.pendingCard = null;
        P.gameData.phaseCompleted = false;

        /* ---------- 初始化心理干擾系統 ---------- */

        // 初始化所有玩家的心理干擾資料
        P.initMentalData();

        // 取得初始化後的最新狀態
        P.gameData = P.STATE.get();

        if (!P.gameData) {
            P.STATE.clear();
            P.gameData = null;

            P.showInlineMessage(
                "心理干擾資料初始化失敗，請重新開始遊戲。"
            );

            return;
        }

        P.queueLog("遊戲開始，本局隱藏規則已隨機分配。");
        P.queueLog(`本局共有 ${P.gameData.playerCount} 位玩家。`);
        P.queueLog("所有玩家初始精神值為 4 點。");
        P.queueLog("心理干擾系統已初始化。");

        if (!P.save()) {
            P.STATE.clear();
            P.gameData = null;

            P.showInlineMessage(
                "遊戲儲存失敗，請重新嘗試開始遊戲。"
            );

            return;
        }

        /* ---------- 顯示遊戲畫面 ---------- */

        P.showGamePanels();

        P.renderAll();
    };


    /* ==========================================
       重新開始遊戲
    ========================================== */

    P.resetGame = function () {
        // 停止額外討論計時器並移除畫面
        if (typeof P.hideExtraDiscussion === "function") {
            P.hideExtraDiscussion();
        }

        if (P.STATE.clear() === false) {
            P.showInlineMessage(
                "無法清除目前遊戲存檔，重新開始失敗。"
            );
            return;
        }

        P.gameData = null;
        P.pendingAction = null;
        P.selectedInventoryItem = null;
        P.selectedRuleId = null;
        P.currentExplorationLocation = null;
        P.processing = false;

        const el = P.el;

        P.setVisible(el.setupPanel, true);
        P.setVisible(el.rulesPanel, false);
        P.setVisible(el.playersPanel, false);
        P.setVisible(el.roundPanel, false);
        P.setVisible(el.logPanel, false);
        P.setVisible(el.bottomControls, false);
        P.setVisible(el.endingPanel, false);

        el.endingTitle.textContent = "";
        el.endingDescription.textContent = "";

        el.playerCount.value = "5";

        // 重置玩家背包
        if (el.inventoryGrid) {
            el.inventoryGrid.innerHTML = "";
        }

        if (el.inventoryDetail) {
            el.inventoryDetail.hidden = true;
        }

        if (el.useItemButton) {
            el.useItemButton.disabled = true;
        }

        // 重置操作提示
        if (el.actionResult) {
            el.actionResult.textContent = "請選擇玩家及行動。";
        }

        el.mainStatus.textContent = "等待遊戲開始";
        el.mainStatus.style.color = "";

        el.roundNumber.textContent = "0";

        el.gameLog.innerHTML =
            "<p>— 尚無遊戲紀錄。</p>";

        P.renderPlayerSetup();

        // 清除動態卡牌區
        [
            "eventCardPicker",
            "eventCardResult",
            "exploreCardPicker",
            "exploreCardResult",
            "verifyCardPicker",
            "mentalCardPicker",
            "eventActionOptions",
            "companionAbilityOptions"
        ].forEach(id => {
            const node = P.$(id);

            if (node) {
                node.innerHTML = "";
                node.hidden = true;
            }
        });

        // 清除心理干擾暫存狀態
        P.pendingMentalPlayerId = null;
        P.pendingMentalReason = null;
    };


    /* ==========================================
       綁定事件
    ========================================== */

    P.initSetup = function () {
        const el = P.el;

        el.playerCount.addEventListener(
            "change",
            P.renderPlayerSetup
        );

        el.startGame.addEventListener(
            "click",
            P.startGame
        );

        el.resetGame.addEventListener(
            "click",
            P.resetGame
        );

        P.renderPlayerSetup();
    };

})();
