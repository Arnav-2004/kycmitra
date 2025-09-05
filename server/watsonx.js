import fetch from "node-fetch";

// IBM watsonx.ai Granite v3 call via Inference API
// Supports either a ready IAM bearer token (WATSONX_API_KEY) or an API key (WATSONX_IAM_APIKEY) for token exchange.

let cachedToken = null;
let cachedTokenExp = 0; // epoch seconds

async function getIamToken() {
  // Prefer provided bearer token
  const bearer = process.env.WATSONX_API_KEY;
  if (bearer && bearer.startsWith("ey")) {
    return bearer;
  }

  const apikey = process.env.WATSONX_IAM_APIKEY;
  if (!apikey) return null;

  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedTokenExp - 60 > now) return cachedToken;

  const resp = await fetch("https://iam.cloud.ibm.com/identity/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ibm:params:oauth:grant-type:apikey",
      apikey,
    }).toString(),
  });
  if (!resp.ok) {
    const t = await resp.text();
    console.error("IAM token error", resp.status, t);
    return null;
  }
  const json = await resp.json();
  cachedToken = json.access_token;
  cachedTokenExp = Math.floor(Date.now() / 1000) + (json.expires_in || 3600);
  return cachedToken;
}

export async function generateWithGranite(prompt) {
  const proj = process.env.WATSONX_PROJECT_ID;
  const space = process.env.WATSONX_SPACE_ID;
  const preferSpace = process.env.WATSONX_USE_SPACE === "1";
  const region = process.env.WATSONX_REGION || "us-south";
  if (!proj && !space) return { text: null };

  const token = await getIamToken();
  if (!token) return { text: null };

  // Watsonx.ai text generation endpoint requires the /ml prefix
  const url = `https://${region}.ml.cloud.ibm.com/ml/v1/text/generation?version=2023-05-29`;

  const body = {
    input: prompt,
    parameters: {
      max_new_tokens: 512,
      temperature: 0.2,
      top_p: 0.9,
      repetition_penalty: 1.05,
      stop_sequences: ["QUESTION:"],
    },
    model_id: "ibm/granite-3-8b-instruct",
    ...(preferSpace && space
      ? { space_id: space }
      : proj
      ? { project_id: proj }
      : {}),
  };

  const resp = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!resp.ok) {
    const t = await resp.text();
    console.error(
      "watsonx error",
      resp.status,
      "\nURL:",
      url,
      "\nProject:",
      proj,
      "\nRegion:",
      region,
      "\nBody:",
      JSON.stringify(body),
      "\nResponse:",
      t
    );
    return { text: null };
  }
  const json = await resp.json();
  const text = json?.results?.[0]?.generated_text || null;
  return { text };
}
