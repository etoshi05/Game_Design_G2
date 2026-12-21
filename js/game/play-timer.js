/* ==========================================
   NIGHT ROAD｜額外討論倒數計時器
   檔案：play-timer.js
========================================== */

(() => {
    "use strict";

    const P = window.NIGHTROAD_PLAY;

    if (!P) {
        console.error("NIGHTROAD_PLAY 尚未載入。");
        return;
    }

    let timerInterval = null;


    /* ---------- 取得計時器資料 ---------- */

    function getTimer() {
        return P.gameData?.extraDiscussion || null;
    }


    /* ---------- 計算剩餘時間 ---------- */

    function getRemaining(timer) {
        if (timer.running && timer.endsAt) {
            return Math.max(
                0,
                Math.ceil((timer.endsAt - Date.now()) / 1000)
            );
        }

        return Math.max(
            0,
            Number(timer.remainingSeconds) || 0
        );
    }


    /* ---------- 時間格式 ---------- */

    function formatTime(seconds) {
        const minutes = Math.floor(seconds / 60);
        const remaining = seconds % 60;

        return (
            String(minutes).padStart(2, "0") +
            ":" +
            String(remaining).padStart(2, "0")
        );
    }


    /* ---------- 儲存計時器 ---------- */

    function saveTimer() {
        return P.save();
    }


    /* ---------- 停止計時器 ---------- */

    function stopInterval() {
        if (timerInterval !== null) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
    }

    function runCountdownInterval(timer) {
        stopInterval();
        timerInterval = setInterval(() => {
            const currentRemaining = getRemaining(timer);

            if (currentRemaining <= 0) {
                finishExtraDiscussion();
                return;
            }

            updateDisplay();
        }, 250);
        updateDisplay();
    }


    /* ---------- 更新倒數畫面 ---------- */

    function updateDisplay() {
        const timer = getTimer();

        if (!timer) return;

        const display = document.getElementById(
            "extraDiscussionTimerDisplay"
        );

        const status = document.getElementById(
            "extraDiscussionTimerStatus"
        );

        const toggleButton = document.getElementById(
            "extraDiscussionTimerToggle"
        );

        if (!display || !status || !toggleButton) {
            return;
        }

        const remaining = getRemaining(timer);

        display.textContent = formatTime(remaining);

        if (remaining <= 0) {
            display.style.color = "#e05252";
            status.textContent = "額外討論時間結束";
            toggleButton.textContent = "已結束";
            toggleButton.disabled = true;
        } else if (timer.running) {
            display.style.color = "#c9a66b";
            status.textContent = "全隊額外討論中";
            toggleButton.textContent = "暫停";
            toggleButton.disabled = false;
        } else {
            display.style.color = "#c9a66b";
            status.textContent = "討論時間已暫停";
            toggleButton.textContent = "繼續";
            toggleButton.disabled = false;
        }
    }


    /* ==========================================
       額外討論結束
    ========================================== */

    function finishExtraDiscussion() {
        stopInterval();

        const timer = getTimer();

        if (!timer) return;

        timer.remainingSeconds = 0;
        timer.running = false;
        timer.endsAt = null;

        // 清除額外討論狀態
        P.gameData.extraDiscussion = null;
        P.queueLog("舊式懷錶的額外討論時間結束。");
        if (!saveTimer()) {
            P.gameData = P.STATE.get();
            const restoredTimer = getTimer();
            if (restoredTimer?.running) runCountdownInterval(restoredTimer);
            P.renderAll();
            P.showInlineMessage("額外討論結束狀態儲存失敗，已還原。", "error");
            return;
        }

        // 移除額外討論計時器視窗
        P.hideExtraDiscussion();

        // 恢復原本遊戲畫面
        P.renderAll();

        if (P.el?.hostHintText) {
            P.el.hostHintText.textContent =
                "額外討論時間結束，請繼續原本的遊戲流程。";

            P.el.hostHintText.style.color = "#c9a66b";
        }

        if (P.el?.actionResult) {
            P.el.actionResult.textContent =
                "舊式懷錶的額外討論已結束。";
        }
    }


    /* ==========================================
       開始倒數
    ========================================== */

    function startCountdown() {
        const timer = getTimer();

        if (!timer) return;

        // 使用原本的結束時間計算剩餘秒數
        const remaining = getRemaining(timer);

        if (remaining <= 0) {
            finishExtraDiscussion();
            return;
        }

        // 保存目前剩餘時間，避免重新整理後重置
        timer.remainingSeconds = remaining;
        timer.running = true;
        timer.endsAt =
            Date.now() + remaining * 1000;

        if (!saveTimer()) {
            P.gameData = P.STATE.get();
            P.showInlineMessage("額外討論計時器儲存失敗，已還原。", "error");
            const restoredTimer = getTimer();
            if (restoredTimer?.running) runCountdownInterval(restoredTimer);
            return;
        }

        runCountdownInterval(timer);
    }


    /* ==========================================
       暫停倒數
    ========================================== */

    function pauseCountdown() {
        const timer = getTimer();

        if (!timer) return;

        timer.remainingSeconds = getRemaining(timer);
        timer.running = false;
        timer.endsAt = null;

        stopInterval();

        if (!saveTimer()) {
            P.gameData = P.STATE.get();
            P.showInlineMessage("額外討論計時器儲存失敗，已還原。", "error");
            const restoredTimer = getTimer();
            if (restoredTimer?.running) runCountdownInterval(restoredTimer);
            return;
        }
        updateDisplay();
    }


    /* ==========================================
       暫停／繼續
    ========================================== */

    function toggleCountdown() {
        const timer = getTimer();

        if (!timer) return;

        if (timer.running) {
            pauseCountdown();
        } else {
            startCountdown();
        }
    }


    /* ==========================================
       重新開始倒數
    ========================================== */

    function resetCountdown() {
        const timer = getTimer();

        if (!timer) return;

        stopInterval();

        const duration =
            Number(timer.durationSeconds) || 180;

        timer.remainingSeconds = duration;
        timer.running = true;
        timer.endsAt =
            Date.now() + duration * 1000;

        if (!saveTimer()) {
            P.gameData = P.STATE.get();
            P.showInlineMessage("額外討論計時器儲存失敗，已還原。", "error");
            const restoredTimer = getTimer();
            if (restoredTimer?.running) runCountdownInterval(restoredTimer);
            return;
        }

        updateDisplay();

        timerInterval = setInterval(() => {
            if (getRemaining(timer) <= 0) {
                finishExtraDiscussion();
                return;
            }

            updateDisplay();
        }, 250);
    }


    /* ==========================================
       建立額外討論介面
    ========================================== */

    P.renderExtraDiscussion = function (anchor) {
        const timer = getTimer();

        if (!timer || !anchor) return;

        let panel = document.getElementById(
            "extraDiscussionTimerPanel"
        );

        if (!panel) {
            panel = document.createElement("section");
            panel.id = "extraDiscussionTimerPanel";
            panel.className = "discussion-timer-panel";

            panel.innerHTML = `
                <div class="discussion-timer-heading">
                    舊式懷錶｜額外規則討論
                </div>

                <div
                    id="extraDiscussionTimerDisplay"
                    class="discussion-timer-display"
                >03:00</div>

                <div
                    id="extraDiscussionTimerStatus"
                    class="discussion-timer-status"
                >全隊額外討論中</div>

                <div class="discussion-timer-buttons">
                    <button
                        type="button"
                        id="extraDiscussionTimerToggle"
                        class="primary-btn"
                    >暫停</button>

                    <button
                        type="button"
                        id="extraDiscussionTimerReset"
                        class="secondary-btn"
                    >重新計時</button>

                    <button
                        type="button"
                        id="extraDiscussionFinish"
                        class="danger-btn"
                    >結束討論</button>
                </div>
            `;

            // 暫停／繼續
            document
                .getElementById("extraDiscussionTimerToggle")
                .addEventListener("click", toggleCountdown);

            // 重新計時
            document
                .getElementById("extraDiscussionTimerReset")
                .addEventListener("click", resetCountdown);

            // 提前結束討論
            document
                .getElementById("extraDiscussionFinish")
                .addEventListener("click", () => {
                    finishExtraDiscussion();
                });
        }

        // 確保計時器位於目前指定的位置
        if (
            panel.parentElement !== anchor.parentElement ||
            panel.previousElementSibling !== anchor
        ) {
            anchor.insertAdjacentElement(
                "afterend",
                panel
            );
        }

        updateDisplay();

        // 重新整理後恢復原本倒數，不重設完整時間
        if (timer.running) {
            if (getRemaining(timer) <= 0) {
                finishExtraDiscussion();
            } else if (timerInterval === null) {
                startCountdown();
            }
        }
    };


    /* ==========================================
       開始額外討論
    ========================================== */

    P.startExtraDiscussion = function (minutes = 3) {
        if (!P.gameData) return;

        if (P.gameData.extraDiscussion) {
            const timer = getTimer();
            if (timer.running) runCountdownInterval(timer);
            return;
        }

        const duration =
            Math.max(1, Number(minutes) || 3) * 60;

        P.gameData.extraDiscussion = {
            durationSeconds: duration,
            remainingSeconds: duration,
            running: true,
            endsAt: Date.now() + duration * 1000
        };
        P.queueLog(`全隊立即進入額外規則討論，時間 ${duration / 60} 分鐘。`);
        if (!saveTimer()) {
            P.gameData = P.STATE.get();
            P.renderAll();
            P.showInlineMessage("額外討論計時器儲存失敗，已還原操作前狀態。", "error");
            return;
        }

        P.renderAll();
    };


    /* ==========================================
       離開額外討論畫面
    ========================================== */

    P.hideExtraDiscussion = function () {
        stopInterval();

        const panel = document.getElementById(
            "extraDiscussionTimerPanel"
        );

        if (panel) {
            panel.remove();
        }
    };

})();
