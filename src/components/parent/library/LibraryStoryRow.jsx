import StoryCover from "../StoryCover";
import CaselTag from "./CaselTag";
import StoryMarketMenu from "./StoryMarketMenu";
import { CompletedAt, KindBadge, StoryAction, StoryFacts } from "./LibraryStoryCard";
import { coverOf, getCompetency, getOriginLabel, getProgressLabel } from "./storyMeta";

// Dạng danh sách của thẻ truyện (chế độ xem "list")
function LibraryStoryRow({ story }) {
  const progress = getProgressLabel(story);

  return (
    <article className="group card flex flex-col gap-4 p-3 transition hover:shadow-mid sm:flex-row sm:items-center">
      <StoryCover
        cover={coverOf(story)}
        title={story.title}
        className="aspect-[4/3] w-full shrink-0 rounded-2xl sm:w-32"
      />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <CaselTag competency={getCompetency(story)} className="bg-secondary-tint" />
          <KindBadge story={story} />
        </div>
        <h3 className="mt-2 line-clamp-1 text-lg group-hover:text-primary-dark">{story.title}</h3>
        <p className="mt-0.5 line-clamp-1 text-sm text-navy/65">{getOriginLabel(story)}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-navy/60">
          <StoryFacts story={story} />
          <span className={progress.className}>{progress.text}</span>
          <CompletedAt story={story} className="text-secondary-dark" />
        </div>
      </div>

      <div className="flex items-center gap-2 sm:w-52">
        <div className="flex-1">
          <StoryAction story={story} compact />
        </div>
        <StoryMarketMenu story={story} />
      </div>
    </article>
  );
}

export default LibraryStoryRow;
