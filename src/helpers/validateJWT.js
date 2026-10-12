import { NextRequest } from "next/server";
import jwt from "jsonwebtoken";

export const validateJWT = async (request) => {
    try {
        const token = request.cookies.get("token")?.value;
        if (!token) {
            console.log("No token found");
        }
        const jwtSecret = process.env.jwt_secret;
        if (!jwtSecret) {
            console.log("JWT secret not defined");
        }
        const decodedData = await jwt.verify(token, jwtSecret);
        return decodedData.userId;
    } catch (error) {
        console.log(error.message);
    }
};
