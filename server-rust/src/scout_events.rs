// Shared by article search and related posts. SQL expressions use only this
// fixed vocabulary. All remaining user text goes through bound parameters.
use serde_json::{Value, json};

pub struct Event {
    pub label: &'static str,
    aliases: &'static [&'static str],
    short: &'static str,
    // Current and previous editions, with unambiguous local place names.
    editions: &'static [&'static [&'static str]],
}
static EVENTS: &[Event] = &[
    Event {
        label: "세계 스카우트 잼버리",
        aliases: &["세계스카우트잼버리", "세계잼버리", "worldscoutjamboree"],
        short: "wsj",
        editions: &[
            &[
                "26회",
                "2027",
                "그단스크",
                "폴란드",
                "gdańsk",
                "gdansk",
                "poland",
                "26th",
            ],
            &["25회", "2023", "새만금", "saemangeum", "25th"],
        ],
    },
    Event {
        label: "세계스카우트교육총회",
        aliases: &[
            "세계스카우트교육총회",
            "세계교육총회",
            "worldscouteducationcongress",
        ],
        short: "wsec",
        editions: &[
            &["5차", "5회", "2026", "5th"],
            &["4차", "4회", "2023", "4th"],
        ],
    },
    Event {
        label: "세계스카우트총회",
        aliases: &["세계스카우트총회", "세계총회", "worldscoutconference"],
        short: "wsc",
        editions: &[
            &["44차", "44회", "2027", "런던", "london", "44th"],
            &["43차", "43회", "2024", "카이로", "cairo", "43rd"],
        ],
    },
];
fn compact(s: &str) -> String {
    s.chars()
        .filter(|c| !c.is_whitespace())
        .map(|c| c.to_ascii_lowercase())
        .collect()
}

pub fn identify(s: &str) -> Option<(&'static Event, String)> {
    let text = compact(s);
    let (at, event, alias) = EVENTS
        .iter()
        .flat_map(|e| {
            e.aliases
                .iter()
                .copied()
                .chain(std::iter::once(e.short))
                .map(move |alias| (e, alias))
        })
        .filter_map(|(e, alias)| {
            let at = text.find(alias)?;
            if alias == e.short
                && (text[..at].ends_with(|c: char| c.is_ascii_alphabetic())
                    || text[at + alias.len()..].starts_with(|c: char| c.is_ascii_alphabetic()))
            {
                return None;
            }
            Some((at, e, alias))
        })
        .min_by_key(|m| m.0)?;
    let mut rest = text;
    rest.replace_range(at..at + alias.len(), "");
    Some((event, rest))
}

pub fn normalized(column: &str) -> String {
    format!(
        "lower(replace(replace(replace(replace(COALESCE({column},''),' ',''),char(9),''),char(10),''),char(160),''))"
    )
}
pub const META: &str = "title || '|' || COALESCE(subtitle,'') || '|' || COALESCE(tag,'') || '|' || COALESCE(meta_tags,'')";
pub fn all_text() -> String {
    format!("{META} || '|' || COALESCE(content,'')")
}

impl Event {
    pub fn matches(&self, column: &str) -> String {
        let clean = normalized(column);
        let mut parts: Vec<_> = self
            .aliases
            .iter()
            .map(|s| format!("instr({clean},'{s}')>0"))
            .collect();
        // Word boundaries prevent a short form like WSC matching a longer English token.
        parts.push(format!(
            "(' ' || lower(COALESCE({column},'')) || ' ') GLOB '*[^a-z]{}[^a-z]*'",
            self.short
        ));
        format!("({})", parts.join(" OR "))
    }
    pub fn edition(&self, s: &str) -> Option<usize> {
        let text = compact(s);
        // A numbered edition takes precedence over the publication year.
        for exact in [true, false] {
            for (i, set) in self.editions.iter().enumerate() {
                if set.iter().any(|key| {
                    let numbered =
                        key.ends_with(['회', '차']) || key.ends_with("th") || key.ends_with("rd");
                    numbered == exact
                        && text.match_indices(key).any(|(pos, _)| {
                            !numbered || !text[..pos].ends_with(|c: char| c.is_ascii_digit())
                        })
                }) {
                    return Some(i);
                }
            }
        }
        None
    }
    pub fn edition_condition(&self, column: &str, i: usize) -> String {
        let clean = normalized(column);
        // Do not read the last digit of 44차 as 4차, or 2025회 as 25회.
        let marker = |key: &str| {
            if key.ends_with(['회', '차']) || key.ends_with("th") || key.ends_with("rd") {
                format!("(' ' || {clean}) GLOB '*[^0-9]{key}*'")
            } else {
                format!("instr({clean},'{key}')>0")
            }
        };
        let positive = self.editions[i]
            .iter()
            .map(|x| marker(x))
            .collect::<Vec<_>>()
            .join(" OR ");
        let other = marker(self.editions[1 - i][0]);
        let current = marker(self.editions[i][0]);
        format!("(({positive}) AND (NOT ({other}) OR {current}))")
    }
    pub fn filter<'a>(&self, rest: &'a str) -> (Option<usize>, &'a str) {
        for (i, set) in self.editions.iter().enumerate() {
            for key in *set {
                let cleaned = rest.strip_prefix('제').unwrap_or(rest);
                if let Some(tail) = cleaned.strip_prefix(key) {
                    return (Some(i), tail.strip_prefix('년').unwrap_or(tail));
                }
            }
        }
        (None, rest)
    }
    pub fn info(&self, edition: Option<usize>) -> Value {
        json!({"name":self.label,"editions":self.editions.iter().map(|set|set[0]).collect::<Vec<_>>(),"edition":edition.map(|i|self.editions[i][0])})
    }
    pub fn snippet(&self, row: &Value) -> Option<String> {
        if ["title", "subtitle"].iter().any(|key| {
            row[key]
                .as_str()
                .and_then(identify)
                .is_some_and(|(e, _)| e.label == self.label)
        }) {
            return None;
        }
        let plain = String::from(crate::post_routes::post_excerpt(row, 32000));
        if plain.starts_with('{') || plain.starts_with('[') {
            return None;
        }
        let txt = compact(&plain);
        let pos = self.aliases.iter().filter_map(|s| txt.find(s)).min()?;
        let index = txt[..pos].chars().count();
        let at = plain
            .chars()
            .enumerate()
            .filter(|(_, c)| !c.is_whitespace())
            .nth(index)?
            .0;
        let from = at.saturating_sub(32);
        let mut body = plain.chars().skip(from).take(88).collect::<String>();
        if from > 0 {
            body.insert(0, '…')
        }
        if plain.chars().nth(from + 88).is_some() {
            body.push('…')
        }
        Some(body)
    }
}
