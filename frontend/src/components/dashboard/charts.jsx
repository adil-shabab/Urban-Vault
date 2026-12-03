// Small, dependency-free charts for the dashboard. Each shows ONE measure, so each
// uses a single hue (vault ink); values are always written as text, and every mark
// has a hover tooltip and a screen-reader table.
import { Box, Stack, Tooltip, Typography } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import { tokens } from "../../theme";

const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const weekdayFmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" });

/** Vertical bars: tickets raised per day. */
export function TrendBars({ data, height: fixedHeight }) {
  const height = fixedHeight ?? (typeof window !== "undefined" && window.innerWidth < 600 ? 150 : 210);
  const max = Math.max(...data.map((d) => d.count));
  // A "nice" scale top: even numbers, so the middle gridline is a whole number.
  const top = max <= 1 ? 1 : max % 2 ? max + 1 : max;
  const total = data.reduce((sum, d) => sum + d.count, 0);
  return (
    <Box>
      <Stack direction="row" alignItems="baseline" spacing={1} mb={1.5}>
        <Typography sx={{ fontSize: 26, fontWeight: 800, lineHeight: 1 }}>{total}</Typography>
        <Typography variant="body2" color="text.secondary">
          raised in the last 14 days{max ? `, busiest day ${max}` : ""}
        </Typography>
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: 1 }}>
      <Stack aria-hidden justifyContent="space-between" sx={{ height, color: "text.secondary", fontSize: 11, textAlign: "right", mt: "-6px", mb: "-6px" }}>
        <span>{top}</span>
        <span>{top > 1 ? top / 2 : ""}</span>
        <span>0</span>
      </Stack>
      <Box
        aria-hidden
        sx={{
          display: "grid",
          gridTemplateColumns: `repeat(${data.length}, 1fr)`,
          alignItems: "end",
          gap: "2px",
          height,
          borderBottom: `1px solid ${tokens.line}`,
          // recessive gridlines at 50% and 100%
          backgroundImage: `linear-gradient(${tokens.line} 1px, transparent 1px)`,
          backgroundSize: `100% ${height / 2}px`,
        }}
      >
        {data.map((d) => {
          const day = new Date(d.date);
          return (
            <Tooltip key={d.date} title={`${weekdayFmt.format(day)}: ${d.count} ticket${d.count === 1 ? "" : "s"}`} placement="top">
              {/* full-height hit target, bigger than the mark */}
              <Box sx={{ height: "100%", display: "flex", alignItems: "flex-end", justifyContent: "center", cursor: "default", "&:hover > div": { bgcolor: tokens.accent } }}>
                <Box
                  sx={{
                    width: "70%",
                    maxWidth: 14,
                    height: `${(d.count / top) * 100}%`,
                    minHeight: d.count ? 4 : 0,
                    bgcolor: tokens.ink,
                    borderRadius: "4px 4px 0 0",
                    transition: "background-color .15s",
                  }}
                />
              </Box>
            </Tooltip>
          );
        })}
      </Box>
      </Box>
      <Stack direction="row" justifyContent="space-between" mt={0.75} sx={{ pl: 2.5 }}>
        <Typography variant="caption" color="text.secondary">
          {dayFmt.format(new Date(data[0].date))}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Today
        </Typography>
      </Stack>
      <table style={visuallyHidden}>
        <caption>Tickets raised per day, {total} in total</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.date}>
              <th scope="row">{weekdayFmt.format(new Date(d.date))}</th>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Box>
  );
}

/** Horizontal bars with the label and value as text: magnitude for a short list. */
export function BarList({ items, icon, emptyText = "Nothing to show yet.", onSelect }) {
  if (!items.length) {
    return (
      <Typography variant="body2" color="text.secondary">
        {emptyText}
      </Typography>
    );
  }
  const max = Math.max(...items.map((i) => i.count));
  return (
    <Stack component="ul" spacing={1.5} sx={{ listStyle: "none", m: 0, p: 0 }}>
      {items.map((item) => (
        <Box
          component="li"
          key={item.id}
          onClick={onSelect ? () => onSelect(item) : undefined}
          sx={{ cursor: onSelect ? "pointer" : "default", borderRadius: "8px", "&:hover .bar": onSelect ? { bgcolor: tokens.accent } : {} }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.5} spacing={1}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
              {icon && <Box sx={{ color: "text.secondary", width: 16, textAlign: "center", flexShrink: 0 }}>{icon(item)}</Box>}
              <Typography variant="body2" fontWeight={650} noWrap>
                {item.name}
              </Typography>
            </Stack>
            <Typography variant="body2" fontWeight={800}>
              {item.count}
            </Typography>
          </Stack>
          <Box sx={{ height: 6, borderRadius: "3px", bgcolor: tokens.concrete }}>
            <Box className="bar" sx={{ height: "100%", width: `${(item.count / max) * 100}%`, minWidth: 8, borderRadius: "4px", bgcolor: tokens.ink, transition: "background-color .15s" }} />
          </Box>
        </Box>
      ))}
    </Stack>
  );
}
