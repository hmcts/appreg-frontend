@ARCPOC-1823
Feature: Standard Applicants

    @regression @referencedata @standardApplicants @ARCPOC-1189 @ARCPOC-762 @ARCPOC-1823 @ARCPOC-1971 @ARCPOC-2006 @ARCPOC-2020 @ARCPOC-2032
    Scenario Outline: Verify Standard Applicant sorting behaviour
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        Then User Sees Title of Page Contains "Standard applicants"
        Then User Verify The Page URL Contains "/reference-data/standard-applicants"
        Then User Sees Page Heading "Standard applicants"
        Then User Should See The Textbox "Code"
        Then User Should See The Textbox "Standard applicant name"
        Then User Should See The Date Field "Active on"
        Then User Sees Text "For example, 27 3 2007" In "Active on" Field
        Then User Should See The Button "Search"
        When User Clicks On The "Search" Button
        Then User Should See The Table "<TableName>"
        Then User Should See Table "<TableName>" Header "Code" Has Sort Order "ascending"
        Then User Should See Table "<TableName>" Header "Name" Has Sort Order "none"
        Then User Should See Table "<TableName>" Header "Use from" Has Sort Order "none"
        Then User Should See Table "<TableName>" Header "Use to" Has Sort Order "none"
        And User Should See Table "<TableName>" Header "Actions" Is Not Sortable
        # Test default sort cycle: ascending -> descending -> ascending
        When User Clicks On Table Header "Code" In Table "<TableName>"
        Then User Should See The Button "Search" Is Enabled
        Then User Should See Table "<TableName>" Header "Code" Has Sort Order "descending"
        Then User Should See Table "<TableName>" Has Rows
        When User Clicks On Table Header "Code" In Table "<TableName>"
        Then User Should See The Button "Search" Is Enabled
        Then User Should See Table "<TableName>" Header "Code" Has Sort Order "ascending"
        Then User Should See Table "<TableName>" Has Rows
        # Test sort cycle: none -> ascending -> descending
        When User Clicks On Table Header "Name" In Table "<TableName>"
        Then User Should See The Button "Search" Is Enabled
        Then User Should See Table "<TableName>" Header "Name" Has Sort Order "ascending"
        Then User Should See Table "<TableName>" Has Rows
        When User Clicks On Table Header "Name" In Table "<TableName>"
        Then User Should See The Button "Search" Is Enabled
        Then User Should See Table "<TableName>" Header "Name" Has Sort Order "descending"
        Then User Should See Table "<TableName>" Has Rows
        # Test date "Use from" column sort cycle: none -> ascending -> descending
        When User Clicks On Table Header "Use from" In Table "<TableName>"
        Then User Should See The Button "Search" Is Enabled
        Then User Should See Table "<TableName>" Header "Use from" Has Sort Order "ascending"
        Then User Should See Table "<TableName>" Has Rows
        When User Clicks On Table Header "Use from" In Table "<TableName>"
        Then User Should See The Button "Search" Is Enabled
        Then User Should See Table "<TableName>" Header "Use from" Has Sort Order "descending"
        Then User Should See Table "<TableName>" Has Rows
        # Test date "Use to" column sort cycle: none -> ascending -> descending
        When User Clicks On Table Header "Use to" In Table "<TableName>"
        Then User Should See The Button "Search" Is Enabled
        Then User Should See Table "<TableName>" Header "Use to" Has Sort Order "ascending"
        Then User Should See Table "<TableName>" Has Rows
        When User Clicks On Table Header "Use to" In Table "<TableName>"
        Then User Should See The Button "Search" Is Enabled
        Then User Should See Table "<TableName>" Header "Use to" Has Sort Order "descending"
        Then User Should See Table "<TableName>" Has Rows
        Examples:
            | TableName           |
            | Standard applicants |

    @regression @standardApplicants @core @ARCPOC-762 @ARCPOC-1823 @ARCPOC-1748 @ARCPOC-1822 @ARCPOC-1971 @ARCPOC-1998 @ARCPOC-2006 @ARCPOC-2020 @ARCPOC-2032
    Scenario Outline: Verify Standard Applicant Search functionality
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        Then User Sees Title of Page Contains "Standard applicants"
        Then User Verify The Page URL Contains "/reference-data/standard-applicants"
        Then User Sees Page Heading "Standard applicants"
        When User Clears The Date Field "Active on"
        When User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem Enter day, month and year"
        Then User Enters "<ExceedingLengthCode>" Into The "Code" Textbox
        Then User Enters "<ExceedingLengthName>" Into The "Standard applicant name" Textbox
        When User Set Date Field "Active on" To "<InvalidDate>"
        When User Clicks On The "Search" Button
        Then User Sees Validation Error Banner "There is a problem Code must be 10 characters or fewer Standard applicant name must be 100 characters or fewer Enter a valid date"
        When User Clicks On The "Clear search" Button
        Then User Enters "<InvalidCode>" Into The "Code" Textbox
        When User Clicks On The "Search" Button
        Then User See "No results found." On The Page
        Then User Sees Notification Banner "Important No standard applicants found Try different filters"
        When User Clicks On The "Clear search" Button
        Then User Enters "<Code>" Into The "Code" Textbox
        When User Clicks On The "Search" Button
        Then User Should See The Table "<TableName>"
        Then User Should See Table "<TableName>" Has Rows
        And User Should See Row 1 In Table "<TableName>" With Values:
            | Code   | Name   |
            | <Code> | <Name> |
        Then User Should See The Button "Actions" Is Enabled
        When User Clicks "Actions" Then Sees The Caption Menu With Options "Export CSV, Print PDF" In Table "<TableName>"
        When User Clicks On The "Clear search" Button
        Then User Selects "<Code>" From The Textbox "Code" Autocomplete By Typing "<PartialCode>"
        Then User Selects "<Name>" From The Textbox "Standard applicant name" Autocomplete By Typing "<PartialName>"
        When User Set Date Field "Active on" To "<ValidDate>"
        When User Clicks On The "Search" Button
        Then User Should See The Table "<TableName>"
        Then User Should See Table "<TableName>" Has Rows
<<<<<<< HEAD
<<<<<<< HEAD:cypress/e2e/features/regression/StandardApplicants/StandardApplicants.feature
        When User Clicks "View" Link In Row Of Table "<TableName>" With:
            | Code   | Name   |
            | <Code> | <Name> |
        Then User Verify The Page Path Matches "^/reference-data/standard-applicants/[1-9][0-9]*$"
=======
=======
>>>>>>> e7227510f6c9a40e11e0051e1641bc02e05337e1
        When User Clicks On The "Clear search" Button
        Then User Selects "<Name>" From The Textbox "Standard applicant name" Autocomplete By Typing "<PartialName>"
        And User Verifies The "Code" Textbox Is Empty
        When User Clicks On The "Search" Button
        Then User Should See Row 1 In Table "<TableName>" With Values:
            | Code   | Name   |
            | <Code> | <Name> |
<<<<<<< HEAD
>>>>>>> e75be211 (Add feature files for Court Locations, Result Codes, and Standard Applicants with help details and search functionality):cypress/e2e/features/regression/ReferenceData/StandardApplicants/StandardApplicants.feature
=======
>>>>>>> e7227510f6c9a40e11e0051e1641bc02e05337e1
        Examples:
            | ExceedingLengthCode | ExceedingLengthName                                                                                             | InvalidCode | Code | TableName           | Name                        | PartialCode | PartialName         | InvalidDate | ValidDate |
            | 12345678901         | A very long name that exceeds the maximum length of 100 characters for a standard applicant name in the system. | 1234567890  | BGAS | Standard applicants | British Gas Trading Limited | BGA         | British Gas Trading | 31/02/2025  | today     |

    @regression @standardApplicants @ARCPOC-766 @ARCPOC-1823 @ARCPOC-1971 @ARCPOC-2025 @ARCPOC-1998 @ARCPOC-2006
    Scenario: View a Standard Applicant in read-only mode
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        And User Selects "BGAS" From The Textbox "Code" Autocomplete By Typing "BG"
        When User Clicks On The "Search" Button
        And User Clicks "View" Button In Row Of Table "Standard applicants" With:
            | Code | Name                        | Use from   |
            | BGAS | British Gas Trading Limited | 1 Jun 2016 |
        Then User Verify The Page Path Matches "^/reference-data/standard-applicants/[1-9][0-9]*$"
        And User Sees Title of Page Contains "Standard applicants details"
        And User Sees Page Heading "Standard applicant details"
        And User Should See Summary List Row With Key "Code" And Value "BGAS"
        And User Should See Summary List Row With Key "Standard applicant name" And Value "British Gas Trading Limited"
        And User Should See Summary List Row With Key "Use from" And Value "1 Jun 2016"
        Then User Clicks On The Breadcrumb Link "Standard applicants"
        Then User Verifies The "Code" Textbox Has Selected Value "BGAS"
        And User Should See Row 1 In Table "Standard applicants" With Values:
            | Code | Name                        |
            | BGAS | British Gas Trading Limited |
        Given User Authenticates Via API As "user1"
        When User Makes GET API Request To "/standard-applicants?code=BGAS"
        Then User Verify Response Status Code Should Be "200"
        And User Verify Response Body Property "content[0].code" Should Be "BGAS"
        And User Stores Response Body Property "content[0].standardApplicantId" As "applicantId"
        Given User Navigates To The URL "/standard-applicants/:applicantId?source=bookmark#details"
        Then User Verify The Page Path Matches "^/reference-data/standard-applicants/[1-9][0-9]*$"
        And User Verify The Page URL Contains "?source=bookmark#details"
        And User Should See Summary List Row With Key "Code" And Value "BGAS"

    @regression @standardApplicants @ARCPOC-243 @ARCPOC-1613 @ARCPOC-1774 @ARCPOC-1823 @ARCPOC-1971 @ARCPOC-1998
    Scenario: Export Standard Applicants as a CSV
        Given User Has No Downloaded CSVs
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        Then User Verify The Page URL Contains "/reference-data/standard-applicants"
        Then User Sees Title of Page Contains "Standard applicants"
        Then User Sees Page Heading "Standard applicants"
        # Search and export CSV without providing code or name filters
        When User Clicks On The "Search" Button
        Then User Should See The Table "Standard applicants"
        Then User Should See Table "Standard applicants" Has Rows
        When User Clicks "Actions" Then "Export CSV" From Caption Menu In Table "Standard applicants"
        Then User Verifies CSV ".csv" Is Downloaded
        Given User Has No Downloaded CSVs
        # Search and export CSV with invalid code filter
        Then User Enters "1234567890" Into The "Code" Textbox
        When User Clicks On The "Search" Button
        Then User See "No results found." On The Page
        And User Sees Notification Banner "Important No standard applicants found Try different filters"
        And User Should Not See The Button "Actions"
        When User Clicks On The "Clear search" Button
        # Search and export CSV with combined code and name filters
        Then User Selects "BGAS" From The Textbox "Code" Autocomplete By Typing "BG"
        Then User Selects "British Gas Trading Limited" From The Textbox "Standard applicant name" Autocomplete By Typing "British Gas"
        When User Clicks On The "Search" Button
        Then User Should See The Table "Standard applicants"
        Then User Should See Table "Standard applicants" Header "Code" Has Sort Order "ascending"
        And User Should See Row In Table "Standard applicants" With Values:
            | Code | Name                        | Use from   |
            | BGAS | British Gas Trading Limited | 1 Jun 2016 |
        When User Clicks "Actions" Then "Export CSV" From Caption Menu In Table "Standard applicants"
        Then User Verifies CSV ".csv" Is Downloaded
        And User Verifies The Downloaded CSV Has Headers In Row 1:
            | Applicant Code |
            | Name           |
            | Use From       |
            | Use To         |
        And User Verifies Latest Downloaded CSV Contains Text "BGAS"

    @regression @standardApplicants @ARCPOC-242 @ARCPOC-1823 @ARCPOC-1971 @ARCPOC-1998
    Scenario: Print Standard Applicants as a PDF
        Given User Has No Downloaded PDFs
        When User Signs In With Microsoft SSO As "user1"
        Then User Clicks On The Link Using Exact Text Match "Reference data"
        Then User Sees Title of Page Contains "Standard applicants"
        Then User Verify The Page URL Contains "/reference-data/standard-applicants"
        Then User Sees Page Heading "Standard applicants"
        Then User Selects "BGAS" From The Textbox "Code" Autocomplete By Typing "BG"
        When User Clicks On The "Search" Button
        Then User Should See The Table "Standard applicants"
        Then User Should See Table "Standard applicants" Header "Code" Has Sort Order "ascending"
        And User Should See Row In Table "Standard applicants" With Values:
            | Code | Name                        | Use from   |
            | BGAS | British Gas Trading Limited | 1 Jun 2016 |
        When User Clicks "Actions" Then "Print PDF" From Caption Menu In Table "Standard applicants"
        Then User Sees Success Banner "Successfully printed PDF" Containing "Standard applicant PDF has been successfully printed"
        Then User Verifies PDF ".pdf" Is Downloaded
        And User Verifies Latest Downloaded PDF Is Not Empty
        And User Verifies Latest Downloaded PDF Contains Text "Standard applicants report"
        And User Verifies Latest Downloaded PDF Contains Text "Code: BGAS"
        And User Verifies Latest Downloaded PDF Contains The Following Values:
            | Code     | BGAS                        |
            | Name     | British Gas Trading Limited |
            | Use from | 1 Jun 2016                  |
            | Use to   | —                           |
        And User Verifies Latest Downloaded PDF Does Not Contain The Following Values:
            | ApplicantID      |
            | version          |
            | Title            |
            | Forename         |
            | Surname          |
            | Address line     |
            | Postcode         |
            | Email address    |
            | Telephone number |
            | Mobile number    |
            | Millstream       |
