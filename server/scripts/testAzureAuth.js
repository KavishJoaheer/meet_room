import dotenv from "dotenv";
import { ConfidentialClientApplication } from "@azure/msal-node";

// Explicitly load .env from server root
dotenv.config({ path: "../.env" });

console.log("ENV CHECK:", {
  AZURE_CLIENT_ID: process.env.AZURE_CLIENT_ID,
  AZURE_TENANT_ID: process.env.AZURE_TENANT_ID,
  HAS_SECRET: !!process.env.AZURE_CLIENT_SECRET
});

const cca = new ConfidentialClientApplication({
  auth: {
    clientId: process.env.AZURE_CLIENT_ID,
    authority: `https://login.microsoftonline.com/${process.env.AZURE_TENANT_ID}`,
    clientSecret: process.env.AZURE_CLIENT_SECRET,
  },
});

async function testAzure() {
  try {
    const result = await cca.acquireTokenByClientCredential({
      scopes: ["https://graph.microsoft.com/.default"],
    });

    console.log("✅ SUCCESS: Azure token acquired");
  } catch (error) {
    console.error("❌ FAIL:", error.errorCode, error.errorMessage);
  }
}

testAzure();
