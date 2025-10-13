import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase/client";

export type Review = {
  id: string;
  course_code: string;
  review: string;
  created_at: string;
  program: string | null;
};

export type VoteCounts = Record<string, { up: number; down: number }>;

function getOrCreateClientId(): string {
  let v = localStorage.getItem("wtcg_client_id");
  if (!v) {
    v = crypto.randomUUID();
    localStorage.setItem("wtcg_client_id", v);
  }
  return v;
}

async function fetchVoteCounts(ids: string[]) {
  const { data, error } = await supabase
    .from("review_votes")
    .select("review_id, vote")
    .in("review_id", ids);
  if (error) return {} as VoteCounts;

  const map: VoteCounts = {};
  for (const row of (data as any[]) ?? []) {
    const id = row.review_id as string;
    const v = row.vote as number;
    map[id] ??= { up: 0, down: 0 };
    if (v === 1) map[id].up++;
    else if (v === -1) map[id].down++;
  }
  return map;
}

export function useCourseReviews() {
  const [courseCodes, setCourseCodes] = useState<string[]>([]);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);

  const [reviews, setReviews] = useState<Review[]>([]);
  const [votes, setVotes] = useState<VoteCounts>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadingCodes, setLoadingCodes] = useState(true);
  const [loadingReviews, setLoadingReviews] = useState(false);

  // Per-course cache to avoid refetching on pill change
  const [cache, setCache] = useState<
    Record<string, { reviews: Review[]; votes: VoteCounts }>
  >({});

  const fetchCourseCodes = useCallback(async () => {
    setLoadingCodes(true);
    setErrorMsg(null);

    const { data, error } = await supabase
      .from("reviews")
      .select("course_code")
      .order("course_code", { ascending: true });

    setLoadingCodes(false);

    if (error) {
      setErrorMsg(error.message);
      setCourseCodes([]);
      return;
    }
    const uniq = Array.from(
      new Set(
        (data ?? [])
          .map((r: any) => String(r.course_code || "").trim())
          .filter(Boolean)
      )
    );
    setCourseCodes(uniq);
    if (!selectedCode && uniq.length) setSelectedCode(uniq[0]);
  }, [selectedCode]);

  const fetchReviews = useCallback(
    async (code: string | null, force = false) => {
      if (!code) return;

      // Serve from cache unless forced
      if (!force && cache[code]) {
        setReviews(cache[code].reviews);
        setVotes(cache[code].votes);
        return;
      }

      setLoadingReviews(true);
      setErrorMsg(null);

      const { data, error } = await supabase
        .from("reviews")
        .select("*")
        .eq("course_code", code)
        .order("created_at", { ascending: false });

      if (error) {
        setLoadingReviews(false);
        setErrorMsg(error.message);
        setReviews([]);
        setVotes({});
        return;
      }

      const list = (data ?? []) as Review[];
      const ids = list.map((r) => r.id);
      const voteMap = ids.length
        ? await fetchVoteCounts(ids)
        : ({} as VoteCounts);

      setReviews(list);
      setVotes(voteMap);
      setLoadingReviews(false);

      setCache((prev) => ({
        ...prev,
        [code]: { reviews: list, votes: voteMap },
      }));
    },
    [cache]
  );

  useEffect(() => {
    void fetchCourseCodes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void fetchReviews(selectedCode);
  }, [selectedCode, fetchReviews]);

  const scoreOf = (id: string) => (votes[id]?.up ?? 0) - (votes[id]?.down ?? 0);

  const sorted = useMemo(() => {
    const copy = [...reviews];
    copy.sort((a, b) => {
      const sA = scoreOf(a.id);
      const sB = scoreOf(b.id);
      if (sB !== sA) return sB - sA;
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
    return copy;
  }, [reviews, scoreOf]);

  const refreshSelected = useCallback(() => {
    if (selectedCode) return fetchReviews(selectedCode, true);
  }, [selectedCode, fetchReviews]);

  const setActiveCourse = useCallback((code: string) => {
    setSelectedCode(code);
  }, []);

  // optimistic like/downvote + keep cache in sync
  const vote = useCallback(
    async (reviewId: string, dir: 1 | -1) => {
      const clientId = getOrCreateClientId();

      setVotes((prev) => {
        const cur = prev[reviewId] ?? { up: 0, down: 0 };
        const next = { ...prev };
        next[reviewId] =
          dir === 1
            ? { up: cur.up + 1, down: cur.down }
            : { up: cur.up, down: cur.down + 1 };
        return next;
      });

      if (selectedCode && cache[selectedCode]) {
        setCache((prev) => {
          const next = { ...prev };
          const vmap = { ...next[selectedCode].votes };
          const cur = vmap[reviewId] ?? { up: 0, down: 0 };
          vmap[reviewId] =
            dir === 1
              ? { up: cur.up + 1, down: cur.down }
              : { up: cur.up, down: cur.down + 1 };
          next[selectedCode] = { ...next[selectedCode], votes: vmap };
          return next;
        });
      }

      const { error } = await supabase.from("review_votes").upsert({
        review_id: reviewId,
        client_id: clientId,
        vote: dir,
      });

      if (error) {
        alert(error.message);
        // Recover exact counts for current course
        const ids = reviews.map((r) => r.id);
        const serverMap = (await fetchVoteCounts(ids)) as VoteCounts;
        setVotes(serverMap);
        if (selectedCode) {
          setCache((prev) => ({
            ...prev,
            [selectedCode]: {
              reviews: prev[selectedCode].reviews,
              votes: serverMap,
            },
          }));
        }
      }
    },
    [cache, selectedCode, reviews]
  );

  const report = useCallback(async (reviewId: string) => {
    const clientId = getOrCreateClientId();
    const reason = prompt("Why are you reporting this review? (optional)");
    const { error } = await supabase.from("review_reports").insert({
      review_id: reviewId,
      reason: reason || null,
      client_id: clientId,
    });
    if (error) alert(error.message);
    else alert("Thanks — report submitted.");
  }, []);

  return {
    state: {
      courseCodes,
      selectedCode,
      reviews: sorted, // expose sorted
      votes,
      loadingCodes,
      loadingReviews,
      errorMsg,
    },
    actions: {
      setActiveCourse,
      refreshSelected,
      vote,
      report,
    },
    utils: { scoreOf },
  };
}
