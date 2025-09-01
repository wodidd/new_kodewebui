"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProgressMessageType = exports.ExecutionStatus = void 0;
/**
 * 执行状态枚举
 */
var ExecutionStatus;
(function (ExecutionStatus) {
    ExecutionStatus["PENDING"] = "pending";
    ExecutionStatus["RUNNING"] = "running";
    ExecutionStatus["COMPLETED"] = "completed";
    ExecutionStatus["FAILED"] = "failed";
    ExecutionStatus["CANCELLED"] = "cancelled";
})(ExecutionStatus || (exports.ExecutionStatus = ExecutionStatus = {}));
/**
 * WebSocket进度消息类型
 */
var ProgressMessageType;
(function (ProgressMessageType) {
    ProgressMessageType["EXECUTION_START"] = "execution.start";
    ProgressMessageType["PROGRESS_UPDATE"] = "progress.update";
    ProgressMessageType["EXECUTION_COMPLETE"] = "execution.complete";
    ProgressMessageType["EXECUTION_ERROR"] = "execution.error";
    ProgressMessageType["EXECUTION_CANCELLED"] = "execution.cancelled";
    ProgressMessageType["SUBSCRIBE_PROGRESS"] = "subscribe.progress";
    ProgressMessageType["UNSUBSCRIBE_PROGRESS"] = "unsubscribe.progress";
})(ProgressMessageType || (exports.ProgressMessageType = ProgressMessageType = {}));
