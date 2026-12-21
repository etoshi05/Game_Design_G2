
/* ==========================================
   NIGHT ROAD｜主持人操作台主程式
   檔案：play.js

   負責：
   1. 初始化遊戲模組
   2. 連接遊戲資料、狀態及效果
   3. 建立遊戲紀錄
   4. 啟動各功能模組
   5. 恢復遊戲進度
   6. 初始化心理干擾系統
========================================== */

document.addEventListener("DOMContentLoaded", () => {

    const P = window.NIGHTROAD_PLAY;

    if (!P) {
        console.error("play-config.js 尚未載入。");
        alert("遊戲主程式載入失敗，請檢查 play-config.js。");
        return;
    }


    /* ==========================================
       取得既有遊戲模組
    ========================================== */

    P.DATA = window.NIGHTROAD_GAME_DATA;
    P.STATE = window.NIGHTROAD_STATE;
    P.SELECTOR = window.NIGHTROAD_CARD_SELECTOR;
    P.EFFECTS = window.NIGHTROAD_CARD_EFFECTS;
    P.HISTORY = window.NIGHTROAD_HISTORY;


    /* ==========================================
       檢查模組是否正確載入
    ========================================== */

    const requiredModules = [
        ["遊戲資料", P.DATA],
        ["遊戲狀態", P.STATE],
        ["卡牌選擇", P.SELECTOR],
        ["卡牌效果", P.EFFECTS],
        ["遊戲紀錄", P.HISTORY]
    ];

    const missingModules = requiredModules
        .filter(([name, module]) => !module)
        .map(([name]) => name);

    if (missingModules.length > 0) {

        console.error(
            "遊戲模組載入失敗：",
            missingModules
        );

        alert(
            "遊戲模組載入不完整，請檢查 play.html 的 script 載入順序。"
        );

        return;
    }


    /* ==========================================
       檢查模組必要功能是否存在
    ========================================== */

    const requiredFunctions = [
        // 遊戲狀態
        [P.STATE, "get"],
        [P.STATE, "load"],
        [P.STATE, "save"],
        [P.STATE, "createGame"],
        [P.STATE, "clear"],

        // 遊戲紀錄
        [P.HISTORY, "snapshot"],
        [P.HISTORY, "undo"],
        [P.HISTORY, "log"],

        // 卡牌模組
        [P.SELECTOR, "getCard"],
        [P.EFFECTS, "apply"],

        // 主程式初始化
        [P, "initElements"],
        [P, "ensureDynamicContainers"],
        [P, "initSetup"],
        [P, "initInventory"],
        [P, "initActions"],
        [P, "initRound"],
        [P, "restoreGame"],
        [P, "renderLogs"],

        // 心理干擾系統
        [P, "initMental"],
        [P, "initMentalData"],
        [P, "triggerMentalInterference"],
        [P, "renderMentalPicker"],
        [P, "startEventMentalChecks"],
        [P, "restoreEventResolution"],

        // 畫面更新
        [P, "renderAll"],
        [P, "renderPhase"],
        [P, "renderPlayers"],
        [P, "renderEventActionOptions"],
        [P, "renderCompanionAbilityOptions"],

        // 玩家操作
        [P, "getActivePlayer"],
        [P, "finishPlayerAction"],

        // 額外討論計時器
        [P, "startExtraDiscussion"],
        [P, "renderExtraDiscussion"],
        [P, "hideExtraDiscussion"]
    ];

    const missingFunctions = requiredFunctions.filter(
        ([module, method]) =>
            typeof module[method] !== "function"
    );

    if (missingFunctions.length > 0) {

        console.error(
            "遊戲模組缺少必要功能：",
            missingFunctions.map(([module, method]) => method)
        );

        alert(
            "遊戲功能載入不完整，請檢查相關 JavaScript 檔案。"
        );

        return;
    }


    /* ==========================================
       初始化遊戲狀態
    ========================================== */

    P.gameData = null;

    P.pendingAction = null;

    P.processing = false;

    P.selectedInventoryItem = null;

    P.selectedRuleId = null;

    P.currentExplorationLocation = null;


    /* ==========================================
       初始化 HTML 元素
    ========================================== */

    if (!P.initElements()) {
        console.error("HTML 元素初始化失敗。");
        return;
    }

    P.renderSetupRuleCounts();


    /* ==========================================
       遊戲紀錄
    ========================================== */

    P.addLog = function (message) {

        if (!P.gameData) {
            return;
        }

        const logged = P.HISTORY.log(message);
        P.gameData = P.STATE.get();

        if (!logged) return false;

        P.renderLogs();
        return true;
    };

    P.queueLog = function (message) {
        if (!P.gameData) return false;
        return P.HISTORY.log(message, { deferSave: true });
    };


    /* ==========================================
       初始化各功能模組
    ========================================== */

    // 建立動態卡牌容器
    P.ensureDynamicContainers();

    // 玩家設定及建立遊戲
    P.initSetup();

    // 玩家道具背包
    P.initInventory();

    // 玩家行動按鈕
    P.initActions();

    // 階段與回合控制
    P.initRound();


    /* ==========================================
       初始化心理干擾系統
    ========================================== */

    // 先清理心理干擾操作容器，再恢復存檔中的待處理心理卡流程。
    // 若在 restoreGame() 後清理，重新整理會把剛恢復的玩家抽卡介面清空。
    P.initMental();


    /* ==========================================
       恢復遊戲
    ========================================== */

    P.restoreGame();


    /* ==========================================
       確認心理干擾狀態
    ========================================== */

    // 恢復後補齊心理干擾資料，不再清空已恢復的待處理介面。
    if (P.gameData) {
        P.initMentalData();
    }


    /* ==========================================
       更新目前玩家的特殊操作介面
    ========================================== */

    const activePlayer = P.getActivePlayer();

    P.renderEventActionOptions(activePlayer);
    P.renderCompanionAbilityOptions(activePlayer);


    console.log("NIGHT ROAD 主持人操作台初始化完成。");

});
