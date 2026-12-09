import { getRoadmap } from "@/backend/features/registry";
import { FeatureBrewery } from "@/frontend/components/FeatureBrewery";

export default function FeaturesPage() {
  return <FeatureBrewery roadmap={getRoadmap()} />;
}
