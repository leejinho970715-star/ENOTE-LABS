import type { Metadata } from "next";
export const metadata: Metadata = {
  title: { absolute: "ProjectFlow | 프로젝트·일정·작업 관리" },
  description: "프로젝트 담당자·일정·작업 진척과 결과물 피드백을 관리하는 ProjectFlow 작업공간입니다. 로그인 후 무료 데모를 확인하세요.",
  robots: { index: false, follow: true },
  alternates: { canonical: "https://enote-labs.vercel.app/projectflow/workspace/" },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "ProjectFlow",
    title: "ProjectFlow | 프로젝트·일정·작업 관리",
    description: "프로젝트의 일정과 담당 업무, 고객 피드백을 한곳에서 확인하세요.",
    url: "https://enote-labs.vercel.app/projectflow/workspace/",
    images: [{
      url: "https://enote-labs.vercel.app/og-agencyflow.png",
      width: 1200,
      height: 630,
      alt: "ProjectFlow 프로젝트 관리 샘플 대시보드",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ProjectFlow | 프로젝트·일정·작업 관리",
    description: "프로젝트의 일정과 담당 업무, 고객 피드백을 한곳에서 확인하세요.",
    images: ["https://enote-labs.vercel.app/og-agencyflow.png"],
  },
};
export {default} from '../../workspace/page';
