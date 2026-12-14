/* ==========================================
   NIGHT ROAD｜規則驗證系統
   檔案：play-verify.js

   負責功能：
   1. 顯示可驗證的規則卡
   2. 自動驗證規則真假
   3. 記錄者｜交叉比對能力
   4. 記錄驗證結果
   5. 完成玩家行動
========================================== */

(() => {
    const P = window.NIGHTROAD_PLAY;

    if (!P) {
        console.error("NIGHTROAD_PLAY 尚未載入。");
        return;
    }


    /* ==========================================
       顯示規則驗證介面
    ========================================== */

    P.renderVerifyPicker = function (player) {
        const container = P.$("verifyCardPicker");

        if (!container) return;

        container.innerHTML = "";

        const wrapper = P.makeElement(
            "div",
            "card-picker"
        );

        const title = P.makeElement(
            "h3",
            "",
            "自動驗證規則"
        );

        const hasMemoryDisruption =
            typeof P.hasMentalEffect === "function" &&
            P.hasMentalEffect(player, "restrict-unverified-rule");

        const guide = P.makeElement(
            "p",
            "",
            "請選擇玩家要驗證的規則卡，系統會依照本局隱藏規則自動判定結果。"
        );

        // MIND-02：記憶錯置提醒
        if (hasMemoryDisruption) {
            guide.textContent +=
                "\n\n【心理干擾｜記憶錯置】" +
                "\n本回合不可使用尚未驗證的規則作為行動依據，" +
                "也不可向隊友宣稱未驗證規則為真。" +
                "\n注意：仍然可以正常進行規則驗證。";

            guide.classList.add("mental-warning");
        }


        /* ==========================================
           規則卡選擇
        ========================================== */

        const select = P.makeElement("select");

        select.className = "setup-field-select";

        const placeholder = P.makeElement(
            "option",
            "",
            "請選擇規則卡"
        );

        placeholder.value = "";

        select.appendChild(placeholder);


        // 顯示所有規則卡
        P.DATA.rules.forEach(card => {
            const option = P.makeElement(
                "option",
                "",
                `${card.id}｜${card.name}`
            );

            option.value = card.id;

            select.appendChild(option);
        });


        /* ==========================================
           規則卡詳細資訊
        ========================================== */

        const detail = P.makeElement(
            "div",
            "selected-card-detail"
        );


        /* ==========================================
           記錄者｜交叉比對能力
        ========================================== */

        const abilityBox = P.makeElement(
            "div",
            "recorder-ability-option"
        );

        const abilityCheckbox = P.makeElement("input");

        abilityCheckbox.type = "checkbox";
        abilityCheckbox.id = "useRecorderAbility";

        const abilityLabel = P.makeElement(
            "label",
            "",
            "使用交叉比對：本次驗證不消耗規則證據卡"
        );

        abilityLabel.htmlFor = "useRecorderAbility";


        // 判斷玩家是否為記錄者
        const isRecorder = player.role === "記錄者";

        // 判斷能力是否已經使用
        const abilityUsed =
            player.specialAbility?.used === true;


        if (isRecorder && !abilityUsed) {
            abilityBox.append(
                abilityCheckbox,
                abilityLabel
            );
        } else if (isRecorder && abilityUsed) {
            abilityBox.appendChild(
                P.makeElement(
                    "p",
                    "",
                    "交叉比對能力本局已使用。"
                )
            );
        }


        /* ==========================================
           確認按鈕
        ========================================== */

        const confirmButton = P.makeElement(
            "button",
            "primary-btn",
            "開始自動驗證"
        );

        confirmButton.type = "button";
        confirmButton.disabled = true;


        /* ==========================================
           選擇規則卡
        ========================================== */

        select.addEventListener("change", () => {
            P.selectedRuleId = select.value || null;

            const card = P.SELECTOR.getCard(
                select.value
            );

            detail.innerHTML = "";

            confirmButton.disabled = !card;

            if (card) {
                P.SELECTOR.renderCardDetail(
                    card,
                    detail
                );
            }
        });


        /* ==========================================
           執行規則驗證
        ========================================== */

        confirmButton.addEventListener("click", () => {
            const card = P.SELECTOR.getCard(
                select.value
            );

            if (!card) {
                P.showInlineMessage(
                    "請先選擇規則卡。"
                );

                return;
            }


            /* ---------- 備份驗證前狀態 ---------- */

            const stateBeforeVerification = JSON.parse(
                JSON.stringify(P.STATE.get())
            );


            /* ---------- 執行自動驗證 ---------- */

            const verification = P.EFFECTS.verifyRule(
                card.id,
                {
                    playerId: player.id,

                    round: P.gameData.currentRound,

                    useRecorderAbility:
                        isRecorder &&
                        !abilityUsed &&
                        abilityCheckbox.checked
                }
            );


            /* ---------- 處理驗證失敗 ---------- */

            if (!verification.success) {
                if (verification.pending) {
                    P.el.actionResult.textContent =
                        verification.message;

                    P.showInlineMessage(
                        verification.message
                    );

                    return;
                }

                P.showInlineMessage(
                    verification.message
                );

                return;
            }


            /* ---------- 取得最新玩家資料 ---------- */

            const currentPlayer = P.STATE.getPlayer(
                player.id
            );

            if (!currentPlayer) {
                P.showInlineMessage(
                    "找不到玩家資料，請重新確認。"
                );

                return;
            }


            /* ==========================================
               記錄玩家行動
            ========================================== */

            if (!Array.isArray(currentPlayer.actions)) {
                currentPlayer.actions = [];
            }

            currentPlayer.actions.push({
                round: P.gameData.currentRound,

                action: "驗證規則",

                cardId: card.id,

                evidenceId: verification.evidenceId,

                recorderAbilityUsed:
                    verification.recorderAbilityUsed,

                evidenceConsumed:
                    verification.evidenceConsumed,

                result: verification.valid
                    ? "true"
                    : "false"
            });


            /* ==========================================
               儲存驗證結果
            ========================================== */

            if (!P.save()) {
                P.STATE.set(
                    stateBeforeVerification
                );

                P.gameData = P.STATE.get();

                P.showInlineMessage(
                    "規則驗證紀錄儲存失敗，已還原驗證前的遊戲狀態。"
                );

                return;
            }


            /* ==========================================
               顯示驗證結果
            ========================================== */

            const ruleTypeNames = {
                true: "真規則",

                false: "假規則",

                conditional: "條件規則"
            };

            const ruleTypeName =
                ruleTypeNames[verification.rule?.type] ||
                "未知類型";


            const verificationText = verification.valid
                ? `驗證成功！這張是「${ruleTypeName}」。`
                : `驗證失敗！這張是「${ruleTypeName}」。`;


            /* ---------- 記錄者能力提示 ---------- */

            const abilityText =
                verification.recorderAbilityUsed
                    ? "\n已使用交叉比對，保留規則證據卡。"
                    : "\n已消耗對應的規則證據卡。";


            /* ---------- 更新結果畫面 ---------- */

            P.el.actionResult.textContent =
                verificationText + abilityText;


            /* ---------- 記錄遊戲紀錄 ---------- */

            P.addLog(
                `${player.name} 驗證 ${card.id}：${verificationText}${abilityText}`
            );


            /* ==========================================
               完成玩家行動
            ========================================== */

            P.finishPlayerAction(currentPlayer);
        });


        /* ==========================================
           加入畫面
        ========================================== */

        wrapper.append(
            title,
            guide,
            select,
            detail,
            abilityBox,
            confirmButton
        );

        container.appendChild(wrapper);
    };


})();