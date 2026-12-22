interface TokenUsage {
  input_tokens: number;
  output_tokens: number;
  input_tokens_details?: {
    cached_tokens?: number;
    cache_write_tokens?: number;
    cache_write_tokens_details?: {
      ttl_30m_tokens?: number;
      ttl_12h_tokens?: number;
    };
  };
}

export function calculateAICost(usage: TokenUsage) {
  const inputTokens = usage.input_tokens ?? 0;
  const outputTokens = usage.output_tokens ?? 0;

  const cachedTokens =
    usage.input_tokens_details?.cached_tokens ?? 0;

  const cacheWrite30m =
    usage.input_tokens_details?.cache_write_tokens_details
      ?.ttl_30m_tokens ?? 0;

  const cacheWrite12h =
    usage.input_tokens_details?.cache_write_tokens_details
      ?.ttl_12h_tokens ?? 0;

  const regularInputTokens = Math.max(
    0,
    inputTokens - cachedTokens - cacheWrite30m - cacheWrite12h
  );

  const cost =
    (regularInputTokens * 0.10 +
      cachedTokens * 0.01 +
      cacheWrite30m * 0.125 +
      cacheWrite12h * 0.25 +
      outputTokens * 0.50) / 1_000_000;

  return {
    inputTokens,
    cachedTokens,
    cacheWrite30m,
    cacheWrite12h,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    estimatedCostUSD: Number(cost.toFixed(10)),
  };
}
