import PropTypes from "prop-types";

export const sectionPropType = PropTypes.shape({
  title: PropTypes.string,
  handle: PropTypes.string,
  description: PropTypes.string,
  status: PropTypes.string,
  hook: PropTypes.string,
  type: PropTypes.string,
  placement: PropTypes.string,
  previewTone: PropTypes.string,
  sectionType: PropTypes.string,
  sectionTypeLabel: PropTypes.string,
  designName: PropTypes.string,
  recommendedUseCase: PropTypes.string,
  whyThisMatters: PropTypes.string,
  tags: PropTypes.arrayOf(PropTypes.string),
  businessCategories: PropTypes.arrayOf(PropTypes.string),
  customizationOptions: PropTypes.arrayOf(PropTypes.string),
  useCases: PropTypes.arrayOf(PropTypes.string),
  price: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
});
