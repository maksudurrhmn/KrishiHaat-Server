export {};

declare global {
  namespace Express {
    interface Request {
      authUser?: {
        id: string;
        name: string;
        email: string;
        role: "user" | "operator" | "admin";
        isVerified: boolean;
        phone?: string;
        district?: string;
        address?: string;
        farmName?: string;
      };
    }
  }
}
