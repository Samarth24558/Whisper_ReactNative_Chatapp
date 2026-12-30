import type { NextFunction, Request, Response } from "express";
import type { AuthRequest } from "../middleware/auth";
import { User } from "../models/User";
import { clerkClient, getAuth } from "@clerk/express";

export async function getMe(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.userId;

    const user = await User.findById(userId);

    if (!user) {
      res.status(404).json({ message: "User not found" });
      return;
    }

    res.status(200).json(user);
  } catch (error) {
    res.status(500);
    next(error);
  }
}

export async function authCallback(req: Request, res: Response, next: NextFunction) {
  try {
    const { userId: clerkId } = getAuth(req);

    if (!clerkId) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    let user = await User.findOne({ clerkId });

    if (!user) {
      // get user info from clerk and save to db
      const clerkUser = await clerkClient.users.getUser(clerkId);

      user = await User.create({
        clerkId,
        name: clerkUser.firstName
          ? `${clerkUser.firstName} ${clerkUser.lastName || ""}`.trim()
          : clerkUser.emailAddresses[0]?.emailAddress?.split("@")[0],
        email: clerkUser.emailAddresses[0]?.emailAddress,
        avatar: clerkUser.imageUrl,
      });
    }

    res.json(user);
  } catch (error) {
    res.status(500);
    next(error);
  }
}

export async function registerPushToken(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";

    if (!token) {
      res.status(400).json({ message: "Push token is required" });
      return;
    }

    await User.findByIdAndUpdate(req.userId, {
      $addToSet: { pushTokens: token },
    });

    res.status(200).json({ registered: true });
  } catch (error) {
    res.status(500);
    next(error);
  }
}

export async function removePushToken(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";

    if (!token) {
      res.status(400).json({ message: "Push token is required" });
      return;
    }

    await User.findByIdAndUpdate(req.userId, {
      $pull: { pushTokens: token },
    });

    res.status(200).json({ registered: false });
  } catch (error) {
    res.status(500);
    next(error);
  }
}
