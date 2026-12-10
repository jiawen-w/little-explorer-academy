import json
import subprocess
from pathlib import Path
from collections import defaultdict

OUT_DIR = Path(__file__).resolve().parent.parent / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)
REPO = "xiaoyang111222/cn-math-taxonomy"

def fetch_json(rel_path: str):
    print(f"Fetching {rel_path}...")
    res = subprocess.run(
        ["gh", "api", f"repos/{REPO}/contents/{rel_path}", "-H", "Accept: application/vnd.github.raw"],
        capture_output=True,
        check=True,
        text=True,
    )
    return json.loads(res.stdout)

def main():
    topics_raw = fetch_json("data/topics.json")
    deps_raw = fetch_json("data/dependencies.json")

    elem_topics = [t for t in topics_raw if t.get("grade") in (1, 2, 3, 4, 5, 6)]
    elem_ids = {t["id"] for t in elem_topics}
    topic_grade = {t["id"]: t["grade"] for t in elem_topics}

    print(f"Filtered {len(elem_topics)} elementary topics (G1-G6).")

    # Compact topic objects for fast web loading
    by_grade_topics = defaultdict(list)
    for t in elem_topics:
        subj = t.get("subject") or "math"
        compact = {
            "id": t["id"],
            "name": t["name"],
            "subject": subj,
            "domain": t.get("domain") or "",
            "grade": t["grade"],
            "semester": t.get("semester") or "上",
            "chapter": t.get("chapter") or "",
            "description": t.get("description") or "",
            "mastery": t.get("mastery_criteria") or [],
            "diag": t.get("diagnostic_question") or None,
        }
        by_grade_topics[t["grade"]].append(compact)

    # Filter elementary dependencies
    prereq_map = defaultdict(list)
    for d in deps_raw:
        tid = d.get("topicId")
        pid = d.get("prerequisiteId")
        if tid in elem_ids and pid in elem_ids:
            prereq_map[tid].append(pid)

    (OUT_DIR / "deps-elementary.json").write_text(
        json.dumps(prereq_map, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    # Fetch 5 elementary subject question banks
    by_grade_questions = defaultdict(lambda: defaultdict(list))
    total_q = 0
    for subj_file in ("math", "chinese", "english", "science", "morality"):
        qs = fetch_json(f"data/questions/{subj_file}.json")
        for q in qs:
            tid = q.get("topicId")
            if tid not in elem_ids:
                continue
            g = topic_grade[tid]
            item = {
                "id": q.get("id", ""),
                "type": q.get("type", "choice"),
                "difficulty": q.get("difficulty", "basic"),
                "prompt": q.get("prompt", ""),
                "answer": q.get("answer", ""),
                "explanation": q.get("explanation", ""),
            }
            if q.get("choices"):
                item["choices"] = q["choices"]
            elif q.get("options"):
                item["choices"] = q["options"]
            by_grade_questions[g][tid].append(item)
            total_q += 1

    manifest = {
        "source": f"https://github.com/{REPO}",
        "license": "CC BY-NC 4.0",
        "totalTopics": len(elem_topics),
        "totalQuestions": total_q,
        "grades": {},
    }

    for g in range(1, 7):
        t_list = by_grade_topics[g]
        q_map = by_grade_questions[g]
        (OUT_DIR / f"topics-g{g}.json").write_text(
            json.dumps(t_list, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
        (OUT_DIR / f"questions-g{g}.json").write_text(
            json.dumps(q_map, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
        subj_counts = defaultdict(int)
        for t in t_list:
            subj_counts[t["subject"]] += 1
        q_count = sum(len(v) for v in q_map.values())
        manifest["grades"][str(g)] = {
            "topics": len(t_list),
            "questions": q_count,
            "subjects": dict(subj_counts),
        }
        print(f"Grade {g}: {len(t_list)} topics, {q_count} questions")

    (OUT_DIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Done! Total elementary questions saved: {total_q}")

if __name__ == "__main__":
    main()
