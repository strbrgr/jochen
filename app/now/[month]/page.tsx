import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { evaluate } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";
import { useMDXComponents as getMDXComponents } from "@/mdx-components";
import { ImageType } from "@/app/components/image-with-caption";
import { NowTimeline } from "@/app/components/now-timeline";
import { formatMonth, getNowSnapshot, getNowSnapshots, prepareSource } from "@/utils/nowHistory";

type Params = { month: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return getNowSnapshots().map((s) => ({ month: s.month }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { month } = await params;
  return {
    title: `Now, ${formatMonth(month)} | Jochen Stierberger`,
    description: `What I was up to, listening to, and reading in ${formatMonth(month)}.`,
  };
}

const IMAGE_SIZE: Record<number, [number, number]> = {
  [ImageType.Square]: [500, 500],
  [ImageType.Vertical]: [375, 500],
  [ImageType.Horizontal]: [800, 600],
};

// Old versions import images that next/image cannot optimise here, so the
// snapshot gets a data URL and a plain <img> at the live component's sizes.
function SnapshotImage({ src, alt, type, caption }: { src: string; alt: string; type: ImageType; caption?: string }) {
  const [width, height] = IMAGE_SIZE[type] ?? IMAGE_SIZE[ImageType.Vertical];
  return (
    <figure className="mb-6">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="rounded-sm mx-auto" src={src} alt={alt} width={width} height={height} loading="lazy" />
      {caption && <figcaption className="text-sm text-gray-500 text-center mt-2">{caption}</figcaption>}
    </figure>
  );
}

export default async function NowSnapshotPage({ params }: { params: Promise<Params> }) {
  const { month } = await params;
  const snapshot = getNowSnapshot(month);
  const source = snapshot && prepareSource(snapshot.sha);
  if (!snapshot || !source) notFound();

  const { default: Content } = await evaluate(source, { ...runtime, baseUrl: import.meta.url });
  const date = new Date(snapshot.date);

  function SnapshotDate() {
    return (
      <footer className="my-8 text-sm text-gray-400">
        Snapshot from <time dateTime={snapshot!.date}>{date.toLocaleDateString()}</time>
      </footer>
    );
  }

  return (
    <>
      <NowTimeline active={month} />
      <Content components={{ ...getMDXComponents(), ImageWithCaption: SnapshotImage, BuildDate: SnapshotDate }} />
    </>
  );
}
