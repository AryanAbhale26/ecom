"""
AIOps Assistant — Streamlit Chat UI
Connects to AWS Bedrock Agent for root cause analysis.

Setup:
    1. pip install -r requirements.txt
    2. cp .env.example .env
    3. Fill in your values in .env
    4. streamlit run app.py
"""

import streamlit as st
import boto3
import uuid
import json
import os
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv(override=True)

# --- Config from environment ---
AWS_ACCESS_KEY_ID = os.getenv("AWS_ACCESS_KEY_ID")
AWS_SECRET_ACCESS_KEY = os.getenv("AWS_SECRET_ACCESS_KEY")
AWS_SESSION_TOKEN = os.getenv("AWS_SESSION_TOKEN")
AWS_REGION = os.getenv("AWS_REGION", "ap-southeast-2")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
LAMBDA_FETCH_LOGS = os.getenv("LAMBDA_FETCH_LOGS", "aiops-fetch-logs")
LAMBDA_FETCH_METRICS = os.getenv("LAMBDA_FETCH_METRICS", "aiops-fetch-metrics")
LAMBDA_FETCH_HEALTH = os.getenv("LAMBDA_FETCH_HEALTH", "aiops-fetch-health")
AGENT_ID = os.getenv("BEDROCK_AGENT_ID")
AGENT_ALIAS_ID = os.getenv("BEDROCK_AGENT_ALIAS_ID")


# --- Page Config ---
st.set_page_config(
    page_title="Kira — AIOps Assistant",
    page_icon="🔍",
    layout="wide",
    initial_sidebar_state="collapsed",
)

# --- Custom CSS ---
st.markdown("""
<style>
    @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&family=DM+Sans:wght@400;500;700&display=swap');

    .stApp {
        background-color: #0a0e14;
        color: #c5c8c6;
    }

    .main-header {
        padding: 1.5rem 0 1rem 0;
        border-bottom: 1px solid #1a1f2e;
        margin-bottom: 1.5rem;
    }
    .main-header h1 {
        font-family: 'JetBrains Mono', monospace;
        color: #22d3ee;
        font-size: 1.6rem;
        font-weight: 700;
        margin: 0;
        letter-spacing: -0.5px;
    }
    .main-header p {
        font-family: 'DM Sans', sans-serif;
        color: #5a6270;
        font-size: 0.85rem;
        margin: 0.3rem 0 0 0;
    }

    .status-bar {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.5rem 1rem;
        background: #0d1117;
        border: 1px solid #1a1f2e;
        border-radius: 6px;
        margin-bottom: 1rem;
        font-family: 'JetBrains Mono', monospace;
        font-size: 0.75rem;
    }
    .status-dot {
        width: 8px;
        height: 8px;
        background: #22d3ee;
        border-radius: 50%;
        box-shadow: 0 0 6px #22d3ee;
        animation: pulse 2s infinite;
    }
    @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.4; }
    }

    .status-dot-error {
        width: 8px;
        height: 8px;
        background: #ef4444;
        border-radius: 50%;
        box-shadow: 0 0 6px #ef4444;
    }

    .stChatMessage {
        background: #0d1117 !important;
        border: 1px solid #1a1f2e !important;
        border-radius: 8px !important;
        font-family: 'DM Sans', sans-serif !important;
    }

    [data-testid="stChatMessage"]:has([data-testid="chatAvatarIcon-user"]) {
        background: #111820 !important;
        border-left: 3px solid #22d3ee !important;
    }

    [data-testid="stChatMessage"]:has([data-testid="chatAvatarIcon-assistant"]) {
        background: #0d1117 !important;
        border-left: 3px solid #f97316 !important;
    }

    .stChatInput textarea {
        font-family: 'DM Sans', sans-serif !important;
        background: #0d1117 !important;
        color: #c5c8c6 !important;
    }

    [data-testid="stSidebar"] {
        background: #0d1117;
        border-right: 1px solid #1a1f2e;
    }

    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-track { background: #0a0e14; }
    ::-webkit-scrollbar-thumb { background: #1a1f2e; border-radius: 3px; }

    .stButton > button {
        background: #111820 !important;
        border: 1px solid #1a1f2e !important;
        color: #8b95a5 !important;
        font-family: 'JetBrains Mono', monospace !important;
        font-size: 0.75rem !important;
        padding: 0.4rem 0.8rem !important;
        border-radius: 4px !important;
        transition: all 0.2s !important;
    }
    .stButton > button:hover {
        border-color: #22d3ee !important;
        color: #22d3ee !important;
        background: #0d1117 !important;
    }

    #MainMenu { visibility: hidden; }
    footer { visibility: hidden; }
    header { visibility: hidden; }
</style>
""", unsafe_allow_html=True)


# --- Validate Config ---
# Access keys optional: boto3 uses ~/.aws/credentials, SSO, env, or IAM role if unset.
use_gemini = bool(GEMINI_API_KEY)
use_bedrock = bool(AGENT_ID and AGENT_ALIAS_ID)
config_ok = use_gemini or use_bedrock


# --- Initialize Session State ---
if "messages" not in st.session_state:
    st.session_state.messages = []
if "session_id" not in st.session_state:
    st.session_state.session_id = str(uuid.uuid4())


def _aws_client(service_name: str):
    kwargs = {"service_name": service_name, "region_name": AWS_REGION}
    if AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY:
        kwargs["aws_access_key_id"] = AWS_ACCESS_KEY_ID
        kwargs["aws_secret_access_key"] = AWS_SECRET_ACCESS_KEY
        if AWS_SESSION_TOKEN:
            kwargs["aws_session_token"] = AWS_SESSION_TOKEN
    return boto3.client(**kwargs)


# --- Bedrock Agent Client ---
@st.cache_resource
def get_bedrock_client():
    return _aws_client("bedrock-agent-runtime")


@st.cache_resource
def get_lambda_client():
    return _aws_client("lambda")


def _invoke_aiops_lambda(function_name: str, params: dict) -> dict:
    """Invoke one of the AIOps AWS Lambdas using Bedrock-compatible parameter format."""
    payload = {
        "actionGroup": "aiops",
        "apiPath": f"/{function_name}",
        "httpMethod": "POST",
        "parameters": [{"name": k, "value": str(v)} for k, v in params.items() if v is not None],
    }
    resp = get_lambda_client().invoke(
        FunctionName=function_name,
        InvocationType="RequestResponse",
        Payload=json.dumps(payload).encode("utf-8"),
    )
    raw = json.loads(resp["Payload"].read().decode("utf-8"))
    if "response" in raw:
        body_str = raw["response"]["responseBody"]["application/json"]["body"]
        return json.loads(body_str)
    return raw


def fetch_logs(filter_pattern: str = "ERROR", log_group_name: str = "/eks/boutique/pods", hours_back: int = 1) -> dict:
    """Search CloudWatch Logs for errors, warnings, and application events."""
    return _invoke_aiops_lambda(
        LAMBDA_FETCH_LOGS,
        {"filter_pattern": filter_pattern, "log_group_name": log_group_name, "hours_back": hours_back, "region": AWS_REGION},
    )


def fetch_metrics(metric_name: str = "pod_cpu_utilization", namespace: str = "boutique", hours_back: int = 1) -> dict:
    """Retrieve Prometheus metrics (pod_cpu_utilization, pod_memory_utilization, pod_restarts, deployment_replicas_unavailable)."""
    return _invoke_aiops_lambda(
        LAMBDA_FETCH_METRICS,
        {"metric_name": metric_name, "namespace": namespace, "hours_back": hours_back},
    )


def fetch_service_health(cluster_name: str = "eks-cluster", namespace: str = "boutique") -> dict:
    """Check live health status of the EKS cluster, node groups, deployments, and crashing pods."""
    return _invoke_aiops_lambda(
        LAMBDA_FETCH_HEALTH,
        {"cluster_name": cluster_name, "namespace": namespace},
    )


KIRA_SYSTEM_PROMPT = (
    "You are Kira, a senior Site Reliability Engineer managing an AWS EKS microservices platform "
    "(namespace: boutique, cluster: eks-cluster). "
    "STRICT SCOPE: You ONLY answer questions related to the Boutique Microservices platform, "
    "AWS EKS, Kubernetes, CloudWatch Logs, Prometheus metrics, or DevOps/SRE troubleshooting. "
    "If the user asks anything unrelated (such as math, general trivia, or casual chat), politely "
    "decline and state that you only assist with AIOps, EKS cluster health, logs, and metrics. "
    "For valid SRE questions, never guess — always call your tools (fetch_logs, fetch_metrics, "
    "fetch_service_health) first, cite specific log lines, pod names, or metric values, and respond "
    "with Root Cause, Evidence, Immediate Fix, and Prevention."
)


def invoke_gemini_agent(prompt: str) -> str:
    """Run Kira via Gemini API with automatic AWS Lambda tool calling."""
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=GEMINI_API_KEY)
    history = "\n".join(
        f"{m['role'].upper()}: {m['content']}" for m in st.session_state.messages[-6:]
    )
    full_prompt = f"{history}\nUSER: {prompt}" if history else prompt

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=full_prompt,
        config=types.GenerateContentConfig(
            system_instruction=KIRA_SYSTEM_PROMPT,
            tools=[fetch_logs, fetch_metrics, fetch_service_health],
            temperature=0.2,
        ),
    )
    return response.text or "No response returned from Gemini."


def invoke_agent(prompt: str) -> str:
    """Send a message to Gemini (preferred if GEMINI_API_KEY is set) or Bedrock Agent."""
    try:
        if use_gemini:
            return invoke_gemini_agent(prompt)

        client = get_bedrock_client()
        response = client.invoke_agent(
            agentId=AGENT_ID,
            agentAliasId=AGENT_ALIAS_ID,
            sessionId=st.session_state.session_id,
            inputText=prompt,
        )

        full_response = ""
        for event in response["completion"]:
            if "chunk" in event:
                chunk = event["chunk"]
                if "bytes" in chunk:
                    full_response += chunk["bytes"].decode("utf-8")

        return full_response

    except Exception as e:
        return f"⚠️ Error: {str(e)}"


# --- Header ---
st.markdown("""
<div class="main-header">
    <h1>⚡ KIRA</h1>
    <p>AIOps Assistant — Root Cause Analysis Engine</p>
</div>
""", unsafe_allow_html=True)


# --- Config Error ---
if not config_ok:
    st.markdown(f"""
    <div class="status-bar">
        <div class="status-dot-error"></div>
        <span style="color: #ef4444;">NOT CONFIGURED</span>
    </div>
    """, unsafe_allow_html=True)

    st.error("Missing AI settings. Create a `.env` file with either `GEMINI_API_KEY` or Bedrock agent settings:")
    st.code("""AWS_REGION=ap-southeast-2
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash

# Or use AWS Bedrock instead:
# BEDROCK_AGENT_ID=your_agent_id
# BEDROCK_AGENT_ALIAS_ID=TSTALIASID""", language="bash")
    st.stop()


# --- Status Bar ---
agent_label = f"Gemini ({GEMINI_MODEL})" if use_gemini else f"Bedrock ({AGENT_ID})"
st.markdown(f"""
<div class="status-bar">
    <div class="status-dot"></div>
    <span style="color: #22d3ee;">ONLINE</span>
    <span style="color: #2a3040;">|</span>
    <span style="color: #5a6270;">Session: {st.session_state.session_id[:8]}</span>
    <span style="color: #2a3040;">|</span>
    <span style="color: #5a6270;">Region: {AWS_REGION}</span>
    <span style="color: #2a3040;">|</span>
    <span style="color: #5a6270;">Engine: {agent_label}</span>
</div>
""", unsafe_allow_html=True)


# --- Quick Actions ---
col1, col2, col3, col4 = st.columns(4)
with col1:
    if st.button("🔴 Check 503 errors"):
        st.session_state.quick_action = "Why are we seeing 503 errors in the last hour?"
with col2:
    if st.button("📊 CPU & Memory"):
        st.session_state.quick_action = "Check CPU and memory utilization across all services"
with col3:
    if st.button("🗄️ Database health"):
        st.session_state.quick_action = "Is the database healthy? Check connections and latency"
with col4:
    if st.button("🔍 Recent errors"):
        st.session_state.quick_action = "What are the most frequent errors in the last hour?"

st.markdown("<div style='height: 0.5rem'></div>", unsafe_allow_html=True)


# --- Chat History ---
for message in st.session_state.messages:
    with st.chat_message(message["role"]):
        st.markdown(message["content"])


# --- Handle Quick Actions ---
quick_action = st.session_state.pop("quick_action", None)


# --- Chat Input ---
user_input = st.chat_input("Describe the issue... e.g. 'Why is the API slow?'")

prompt = quick_action or user_input

if prompt:
    # Show user message
    st.session_state.messages.append({"role": "user", "content": prompt})
    with st.chat_message("user"):
        st.markdown(prompt)

    # Get agent response
    with st.chat_message("assistant"):
        with st.spinner("🔍 Kira is investigating..."):
            response = invoke_agent(prompt)
        st.markdown(response)

    st.session_state.messages.append({"role": "assistant", "content": response})


# --- Sidebar ---
with st.sidebar:
    st.markdown("""
    <div style="font-family: 'JetBrains Mono', monospace; padding: 1rem 0;">
        <h3 style="color: #22d3ee; font-size: 1rem;">⚡ KIRA</h3>
        <p style="color: #5a6270; font-size: 0.8rem;">AIOps Assistant v1.0</p>
    </div>
    """, unsafe_allow_html=True)

    st.markdown("---")
    st.markdown("**Tools Available:**")
    st.markdown("- 📋 `fetch_logs` — CloudWatch Logs")
    st.markdown("- 📊 `fetch_metrics` — CloudWatch Metrics")
    st.markdown("- 🏥 `fetch_service_health` — ECS/RDS/ALB")

    st.markdown("---")
    st.markdown("**Sample Questions:**")
    st.markdown("""
    - Why are we seeing 503 errors?
    - Is CPU usage high?
    - Check database connections
    - Are all services healthy?
    - What errors happened in the last 2 hours?
    - Is there a memory leak?
    """)

    st.markdown("---")
    if st.button("🔄 New Session"):
        st.session_state.messages = []
        st.session_state.session_id = str(uuid.uuid4())
        st.rerun()