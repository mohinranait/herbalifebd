
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { IAppSettings } from '@/models/app-setting';
type FeatureKey =
  | "wishlist"
  | "productReview"
  | "couponSystem"
  | "flashSale"
  | "bannerSlider"
  | "guestOrder"
  | "latestSection"
  | "offerSection"
  | "featureSection"
  | "bestSelling"
  | "faq"
  | "review"
  | "contact"
  | "whyChooseUs"
  | "aboutCompany";


const featureList: { key: FeatureKey; label: string }[] = [
  { key: "wishlist", label: "Wishlist System" },
  // { key: "productReview", label: "Product Reviews" },
  { key: "couponSystem", label: "Coupon System" },
  // { key: "flashSale", label: "Flash Sale" },
  { key: "bannerSlider", label: "Banner Slider" },
  // { key: "guestOrder", label: "Guest Order" },
  { key: "latestSection", label: "Latest Section (home page)" },
  { key: "offerSection", label: "Offer Section (home page, while a product has a discount)" },
  { key: "featureSection", label: "Feature Section (home page, while a product is featured)" },
  { key: "bestSelling", label: "Best Selling (home page)" },
  { key: "faq", label: "FAQ Section (home page)" },
  { key: "review", label: "Review System" },
  // { key: "contact", label: "Contact Section" },
  { key: "whyChooseUs", label: "Why Choose Us section (home page)" },
  { key: "aboutCompany", label: "About Company Section (home page)" },
];


type Props = {
  settings: IAppSettings;
  callBack: (key: string, value: boolean) => void
}
const FeaturesTab = ({ settings, callBack }: Props) => {
  return (
    <Card className='py-5'>
      <CardHeader>
        <CardTitle>Feature Management</CardTitle>
        <CardDescription>Enable or disable website features</CardDescription>
      </CardHeader>
      <CardContent className=" grid lg:grid-cols-2 gap-4">
        {featureList.map((f) => (
          <div key={f.key} className="flex items-center bg-muted justify-between py-2 rounded px-3  ">
            <p className="font-medium">{f.label}</p>
            <Switch
              checked={settings.features?.[f.key]}
              onCheckedChange={(v) => callBack(`features.${f.key}`, v)}
            />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export default FeaturesTab