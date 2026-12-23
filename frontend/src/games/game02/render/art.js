// 圖集由 art/pixel/g02_air.py 算出；換美術只需要重算圖集或改這個檔案。
import { assetUrl } from '@/utils/assetUrl'
import data from './air.json'

const G = (n) => assetUrl(`/assets/G02/pixel/${n}.png`)
export const ATLAS = { url: G('air'), data }
export const PORTRAITS = [G('face1'), G('face2')]
