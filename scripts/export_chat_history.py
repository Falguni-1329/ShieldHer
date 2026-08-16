import json
import re
import os
from datetime import datetime

def clean_user_content(content):
    if not content:
        return ""
    # Extract content inside <USER_REQUEST> tags if present
    match = re.search(r"<USER_REQUEST>(.*?)</USER_REQUEST>", content, re.DOTALL)
    if match:
        return match.group(1).strip()
    return content.strip()

def get_latest_log():
    brain_dir = r"C:\Users\Asus\.gemini\antigravity-ide\brain"
    if not os.path.exists(brain_dir):
        return None
    latest_log = None
    latest_mtime = 0
    for root, dirs, files in os.walk(brain_dir):
        if "transcript.jsonl" in files:
            path = os.path.join(root, "transcript.jsonl")
            mtime = os.path.getmtime(path)
            if mtime > latest_mtime:
                latest_mtime = mtime
                latest_log = path
    return latest_log

def main():
    log_file = get_latest_log()
    workspace_root = r"c:\Users\Asus\Desktop\Sheildher antigravity"
    
    if not log_file or not os.path.exists(log_file):
        print("Error: Log file not found.")
        return

    chat_entries = []
    
    with open(log_file, "r", encoding="utf-8") as f:
        for line in f:
            try:
                data = json.loads(line.strip())
                source = data.get("source")
                step_type = data.get("type")
                content = data.get("content", "")
                
                if source == "USER_EXPLICIT" and step_type == "USER_INPUT":
                    cleaned = clean_user_content(content)
                    if cleaned: # Skip empty user inputs
                        chat_entries.append(("user", cleaned))
                elif source == "MODEL" and step_type == "PLANNER_RESPONSE":
                    if content:
                        chat_entries.append(("agent", content.strip()))
            except Exception:
                pass
                
    now = datetime.now()
    timestamp_str = now.strftime("%Y%m%d_%H%M%S")
    display_time = now.strftime("%Y-%m-%d %H:%M:%S")
    
    markdown_lines = [
        "# Antigravity Pair Programming Chat History",
        f"\n*Session ID: `6ad1cb44-823e-4d64-a8de-9c8c4bcccba1`*",
        f"*Generated On: {display_time}*",
        "\n---"
    ]
    
    for sender, text in chat_entries:
        if sender == "user":
            markdown_lines.append(f"\n### 👤 User\n\n{text}\n")
        elif sender == "agent":
            markdown_lines.append(f"\n### 🤖 Antigravity (Agent)\n\n{text}\n")
            markdown_lines.append("\n---")
            
    md_content = "\n".join(markdown_lines)
    
    # 1. Update main CHAT_HISTORY.md
    main_output = os.path.join(workspace_root, "CHAT_HISTORY.md")
    with open(main_output, "w", encoding="utf-8") as f:
        f.write(md_content)
        
    # 2. Write to chat_history/CHAT_HISTORY_YYYYMMDD_HHMMSS.md
    history_dir = os.path.join(workspace_root, "chat_history")
    os.makedirs(history_dir, exist_ok=True)
    
    timestamped_output = os.path.join(history_dir, f"CHAT_HISTORY_{timestamp_str}.md")
    with open(timestamped_output, "w", encoding="utf-8") as f:
        f.write(md_content)
        
    print(f"Successfully exported {len(chat_entries)} chat entries:")
    print(f"  * Updated: {main_output}")
    print(f"  * Created: {timestamped_output}")

if __name__ == "__main__":
    main()
