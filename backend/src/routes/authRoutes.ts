import { Router } from "express";
import { authCallback, getMe, registerPushToken, removePushToken } from "../controllers/authController";
import { protectRoute } from "../middleware/auth";

const router = Router();

router.get("/me", protectRoute, getMe);
router.post("/callback", authCallback);
router.post("/push-token", protectRoute, registerPushToken);
router.delete("/push-token", protectRoute, removePushToken);

export default router;
